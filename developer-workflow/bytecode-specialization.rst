.. _bytecode-specialization:

================================
Adding a bytecode specialization
================================

CPython's adaptive interpreter (:pep:`659`) speeds up execution by replacing
frequently executed generic instructions with specialized versions. Each
specializable instruction belongs to a *family*: an adaptive instruction
together with one or more specialized instructions. The adaptive instruction
periodically attempts to specialize itself by calling a ``_Py_Specialize_*``
function, and each specialized instruction checks that its assumptions still
hold, falling back to the generic instruction if they do not.

This guide explains how to add a specialization to CPython, using the
``CONTAINS_OP`` instruction as a worked example. The examples reflect the
current CPython ``main`` branch; APIs and file locations change over time, so
check the linked files if you are working on an older release. For background
on inline caches, instruction families, and evaluating a specialization's
performance, see :cpy-file:`InternalDocs/interpreter.md`.

The worked example is based on
`python/cpython#116385 <https://github.com/python/cpython/pull/116385/files>`__,
the first ``CONTAINS_OP`` specialization (for Python 3.13). That pull request
defined five specialized forms with an older cache and opcode format; the
snippets here are adapted to current ``main``, which defines the two forms
shown below. Follow the current files as the source of truth.


Prerequisites
-------------

You will need a built CPython checkout; see
:ref:`the setup and building guide <setup-building>`. A debug
build configured with ``--enable-pystats`` (for example,
``./configure --with-pydebug --enable-pystats``) is useful for checking
specialization statistics, but it is not required to add a specialization.


Add the specialization family
-----------------------------

In :cpy-file:`Python/bytecodes.c`, instructions are defined using a small DSL.
The ``inst(...)`` form defines a complete bytecode instruction, while
``op(...)`` defines a micro-op used inside a family or macro. To specialize
``CONTAINS_OP``:

1. Change the generic implementation from an ``inst`` to an ``op`` and rename it
   to ``_CONTAINS_OP``. This turns it into a micro-op that can be shared by the
   adaptive and specialized forms.
2. Add a ``specializing op(_SPECIALIZE_CONTAINS_OP, ...)`` that reads the
   adaptive counter from the first cache entry, calls
   ``_Py_Specialize_ContainsOp`` when the counter triggers, and otherwise
   advances the counter.
3. Declare the ``CONTAINS_OP`` family and define the public ``CONTAINS_OP``
   macro from the specializing op and the generic ``_CONTAINS_OP``.
4. Add specialized instructions (for example, ``CONTAINS_OP_DICT`` and
   ``CONTAINS_OP_SET``), each composed of guard micro-ops and an
   implementation micro-op. Specialized forms must have the same inline cache
   size as the base instruction; use ``unused/1`` to skip the shared adaptive
   counter entry.

The relevant part of the family looks like this (implementation bodies are
abbreviated with ``...``):

.. code-block:: c
   :caption: :cpy-file:`Python/bytecodes.c` (simplified)

   family(CONTAINS_OP, INLINE_CACHE_ENTRIES_CONTAINS_OP) = {
       CONTAINS_OP_SET,
       CONTAINS_OP_DICT,
   };

   op(_CONTAINS_OP, (left, right -- b, l, r)) {
       ...
   }

   specializing op(_SPECIALIZE_CONTAINS_OP, (counter/1, left, right -- left, right)) {
       #if ENABLE_SPECIALIZATION
       if (ADAPTIVE_COUNTER_TRIGGERS(counter)) {
           next_instr = this_instr;
           _Py_Specialize_ContainsOp(right, next_instr);
           DISPATCH_SAME_OPARG();
       }
       OPCODE_DEFERRED_INC(CONTAINS_OP);
       ADVANCE_ADAPTIVE_COUNTER(this_instr[1].counter);
       #endif  /* ENABLE_SPECIALIZATION */
   }

   macro(CONTAINS_OP) = _SPECIALIZE_CONTAINS_OP + _CONTAINS_OP + POP_TOP + POP_TOP;

   op(_GUARD_TOS_ANY_DICT, (tos -- tos)) {
       PyObject *o = PyStackRef_AsPyObjectBorrow(tos);
       EXIT_IF(!PyAnyDict_CheckExact(o));
   }

   macro(CONTAINS_OP_DICT) = _GUARD_TOS_ANY_DICT + unused/1 + _CONTAINS_OP_DICT + POP_TOP + POP_TOP;

In this snippet, ``counter/1`` reads the first code unit of the inline cache
(the adaptive counter), while ``unused/1`` skips that shared counter in a
specialized form. Guard micro-ops check the specialization assumptions before
the operation runs and cause the interpreter to fall back to the generic
instruction if a check fails. In the specialized implementation, record
successful hits with ``STAT_INC(CONTAINS_OP, hit)``.

.. note::

   The exact stack manipulation in the macros depends on the current
   interpreter calling convention. For example, through Python 3.14
   ``macro(CONTAINS_OP)`` was simply
   ``_SPECIALIZE_CONTAINS_OP + _CONTAINS_OP``. On current ``main``, stackref
   code generation emits the input stack references as outputs
   (``(left, right -- b, l, r)``) and appends ``POP_TOP`` twice to close them.
   Follow the surrounding instructions in ``Python/bytecodes.c``.


Define the inline cache
-----------------------

Each instruction in a family has an inline cache stored in the bytecode array
directly after the instruction. Its layout is defined by a struct in
:cpy-file:`Include/internal/pycore_code.h`. The first field must be the
adaptive counter; current CPython uses ``_Py_BackoffCounter``, a 16-bit
countdown and backoff counter defined in
:cpy-file:`Include/internal/pycore_structs.h` (with helper macros in
:cpy-file:`Include/internal/pycore_backoff.h`). Add the struct, the cache entry
count macro, and the specialization function declaration:

.. code-block:: c
   :caption: :cpy-file:`Include/internal/pycore_code.h`

   typedef struct {
       _Py_BackoffCounter counter;
   } _PyContainsOpCache;

   #define INLINE_CACHE_ENTRIES_CONTAINS_OP CACHE_ENTRIES(_PyContainsOpCache)

   PyAPI_FUNC(void) _Py_Specialize_ContainsOp(_PyStackRef value, _Py_CODEUNIT *instr);

Cache structs must have the same size and layout on every platform. Use
fixed-width fields; for a 32-bit value use ``uint16_t field[2]`` (and
``uint16_t field[4]`` for a 64-bit value) rather than a C integer type, as in
the existing cache structs. Ensure every member of the family reserves the
same number of cache entries.


Write the specializing function
-------------------------------

The adaptive instruction calls the function declared above. Implement it in
:cpy-file:`Python/specialize.c`. The function inspects the operands (and
sometimes the current cache contents) and either replaces the instruction with
a specialized opcode using ``specialize()``, or records why specialization
failed and resets the instruction using ``unspecialize()``:

.. code-block:: c
   :caption: :cpy-file:`Python/specialize.c` (simplified)

   Py_NO_INLINE void
   _Py_Specialize_ContainsOp(_PyStackRef value_st, _Py_CODEUNIT *instr)
   {
       PyObject *value = PyStackRef_AsPyObjectBorrow(value_st);

       if (PyAnyDict_CheckExact(value)) {
           specialize(instr, CONTAINS_OP_DICT);
           return;
       }
       if (PySet_CheckExact(value) || PyFrozenSet_CheckExact(value)) {
           specialize(instr, CONTAINS_OP_SET);
           return;
       }

       SPECIALIZATION_FAIL(CONTAINS_OP, containsop_fail_kind(value));
       unspecialize(instr);
       return;
   }

The ``specialize()`` and ``unspecialize()`` helpers update the adaptive counter
and specialization statistics. ``containsop_fail_kind()`` is a statistics-only
helper defined under ``#ifdef Py_STATS`` in ``Python/specialize.c``. If the
existing ``SPEC_FAIL_*`` failure kinds do not describe why your specialization
failed, add a new ``SPEC_FAIL_*`` constant alongside the existing definitions
in ``Python/specialize.c`` and return it from such a helper. If the new
numeric kind does not fit under ``SPECIALIZATION_FAILURE_KINDS``, increase
that limit in :cpy-file:`Include/cpython/pystats.h`.


Register specialization statistics
----------------------------------

Specialization statistics are exposed by ``_opcode.get_specialization_stats()``.
Register the new family in ``_Py_GetSpecializationStats()`` in
:cpy-file:`Python/pystats.c`:

.. code-block:: c
   :caption: :cpy-file:`Python/pystats.c`

   err += add_stat_dict(src, stats, CONTAINS_OP, "contains_op");

The key (``"contains_op"``) is the lowercase opcode name. In CPython 3.13 and
3.14, ``add_stat_dict`` was called from ``Python/specialize.c`` with the
older signature ``add_stat_dict(stats, CONTAINS_OP, "contains_op")``; if you
are working on one of those branches, add the call there. In Python 3.15 and
later it lives in ``Python/pystats.c`` as shown. Also make sure the generated
code records runtime events: call
``STAT_INC(BASE_OPCODE, hit)`` in the specialized implementation after its
guards pass, and use ``OPCODE_DEFERRED_INC`` and
``ADVANCE_ADAPTIVE_COUNTER`` in the specializing op, as shown above.


Describe the cache layout for dis
---------------------------------

:mod:`dis` needs to know the size and field names of each instruction's inline
cache. Add the cache layout to ``_cache_format`` in :cpy-file:`Lib/opcode.py`:

.. code-block:: python
   :caption: :cpy-file:`Lib/opcode.py`

   CONTAINS_OP=frozendict(
       counter=1,
   ),

On Python 3.15 and later, ``_cache_format`` uses ``frozendict`` with keyword
arguments as shown. On older branches it is a plain ``dict`` with string keys
(for example, ``"CONTAINS_OP": {"counter": 1}``).

The keys match the fields of ``_PyContainsOpCache`` and the values are the
number of code units each field occupies. ``_inline_cache_entries`` is
computed from this mapping. Do not edit the generated
``Lib/_opcode_metadata.py`` by hand; it is produced by ``make regen-cases``.


Bump the magic number
---------------------

Changing the bytecode cache layout invalidates existing ``.pyc`` files, so
bump the magic number in :cpy-file:`Include/internal/pycore_magic_number.h`.
Add a new line to the "Known values" table in that header using the next
pre-release tag (as instructed by the comment in the header), and increment
``PYC_MAGIC_NUMBER``.

From Python 3.14 onward, ``Lib/importlib/_bootstrap_external.py`` obtains
``MAGIC_NUMBER`` from ``_imp.pyc_magic_number_token``, so the header is the
only place to change on current ``main``. In Python 3.13 and earlier
(including the branch used for ``python/cpython#116385``),
``Lib/importlib/_bootstrap_external.py`` was updated directly. Some older
comments in ``Include/internal/pycore_code.h`` still mention updating
``_bootstrap_external.py``; on current ``main``, changing the header is
sufficient.


Regenerate and rebuild
----------------------

The case generator in :cpy-file:`Tools/cases_generator/` turns
``Python/bytecodes.c`` into C code and Python metadata. Run the focused
regeneration target on Unix and macOS:

.. code-block:: shell

   make regen-cases

On Windows, run ``Platforms\Windows\build.bat --regen``. ``make regen-all``
also regenerates these files, but it rewrites more generated files unrelated
to this change.

Commit the regenerated files. Do not edit generated files such as
``Python/generated_cases.c.h``, ``Python/executor_cases.c.h``,
``Include/internal/pycore_uop_ids.h``, ``Include/opcode_ids.h``,
``Lib/_opcode_metadata.py``, or the generated test files
``Modules/_testinternalcapi/test_cases.c.h`` and ``test_targets.h`` by hand.

.. tip::

   While debugging, changing the bytecode layout without bumping the magic
   number can leave stale ``.pyc`` files. Run ``make pycremoval`` to remove
   in-tree ``__pycache__`` directories and ``.pyc`` files before testing.


Add and run tests
-----------------

Update or add tests for the new specialization. Relevant CPython test files
include:

* :cpy-file:`Lib/test/test_dis.py` -- checks base and adaptive disassembly.
  For ``CONTAINS_OP``, ``test_contains_op_format`` checks base disassembly
  formatting; the file also contains ``@requires_specialization`` tests for
  adaptive disassembly and ``test_show_caches`` for inline cache output.
* :cpy-file:`Lib/test/test__opcode.py` -- verifies that the specialization
  statistics dictionary contains every specializable family with inline caches
  (see ``SpecializationStatsTests``).
* :cpy-file:`Lib/test/test_capi/test_opt.py` -- tests the tier-2 optimizer and
  its executor instructions for specializations.
* :cpy-file:`Modules/_testinternalcapi/testbytecodes.c` and the generated
  ``test_cases.c.h`` and ``test_targets.h`` -- build a test interpreter from
  ``Python/bytecodes.c`` plus test-only instruction overrides. The generated
  headers are recreated by ``make regen-cases`` and normally should not be
  edited by hand.

Add coverage for the generic fallback, a successful specialization, a
deoptimization (miss), disassembly of the cache, and the new statistics key.
Run the relevant test modules, for example:

.. code-block:: shell

   ./python -m test test_dis test__opcode

On Windows, use ``.\python.bat -m test ...`` instead. Also run the C API
optimizer tests in ``test_capi`` and any tests for the instruction you
modified. A build configured with ``--enable-pystats`` makes it possible to
exercise the specialization statistics checks.


.. seealso::

   :pep:`659`
      Python's adaptive interpreter.

   :cpy-file:`InternalDocs/interpreter.md`
      CPython internals documentation covering inline caches, instruction
      families, and specialized instructions.

   :cpy-file:`Tools/cases_generator/interpreter_definition.md`
      The interpreter definition DSL reference.

   `python/cpython#116385 <https://github.com/python/cpython/pull/116385/files>`__
      The original ``CONTAINS_OP`` specialization example.
