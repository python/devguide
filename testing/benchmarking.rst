.. _benchmarking:

============
Benchmarking
============

A change that claims to make Python faster needs numbers, and the numbers need
to be reproducible by a reviewer. This page describes how to build Python for
benchmarking, how to measure a change and how to report the results on an
issue or a pull request.


.. _benchmarking-build:

Build Python for benchmarking
=============================

Benchmarking requires at least a release build (compiled with ``-O3``):

.. code-block:: console

   $ ./configure && make -j

A release build is enough when the difference is large. If the difference is
small, or if the change touches the interpreter core, use a
:ref:`PGO <benchmarking-pgo>` build with :ref:`LTO <benchmarking-lto>`.
Distributors usually enable both PGO and LTO, so results on such a build are
the ones that matter in the end.

To check how an interpreter was built:

.. code-block:: console

   $ ./python -c "import sysconfig; print(sysconfig.get_config_var('CONFIG_ARGS'))"
   '--enable-optimizations' '--with-lto'

Build the reference and the patched interpreters with the same compiler and
the same ``configure`` options. Run ``make clean`` before switching to another
kind of build.

.. _benchmarking-pgo:

Profile Guided Optimization (PGO)
---------------------------------

:option:`python:--enable-optimizations` (``PCbuild\build.bat --pgo`` on
Windows) enables Profile Guided Optimization (PGO). It builds an instrumented
interpreter, runs :envvar:`python:PROFILE_TASK` with it to collect a profile,
and rebuilds the interpreter using that profile. See
:cpy-file:`Lib/test/libregrtest/pgo.py` for the tests that are run by default.

In particular, only the code executed by those tests is optimized for speed. A
function that is not exercised by the profiling task can be slower on a PGO
build than on a release build. If you add a new C function or a new extension
module, check whether its tests are part of the profiling task.

.. _benchmarking-lto:

Link Time Optimization (LTO)
----------------------------

:option:`python:--with-lto` enables Link Time Optimization (LTO). It lets the
compiler inline calls across C files, but not between the interpreter and an
extension module built as a shared library. An LTO build takes much longer, so
use it only when the change is in code linked into the interpreter.


.. _benchmarking-run:

Run benchmarks
==============

.. _benchmarking-micro:

Benchmark a function with pyperf
--------------------------------

Benchmarks should be made with :pypi:`pyperf` instead of :mod:`python:timeit`.
:mod:`!timeit` runs the statement in a single process and only reports the
best run, which does not show how much the timings vary. ``pyperf`` isolates
the benchmark better and reports statistically meaningful results.

``pyperf`` is written in Python, so a copy installed for another Python can
usually be used through :envvar:`python:PYTHONPATH`:

.. code-block:: console

   $ export PYTHONPATH=/path/to/site-packages
   $ ./python -m pyperf timeit 'pass'

For a single statement, use :ref:`pyperf timeit <pyperf:timeit_cmd>`. It takes
the same arguments as :mod:`!timeit`:

.. code-block:: console

   $ ./python -m pyperf timeit -s 'data = list(range(1000, 0, -1))' 'sorted(data)'
   .....................
   Mean +- std dev: 2.61 us +- 0.04 us

For more than one case, write a script:

.. code-block:: python

   import random

   import pyperf

   if __name__ == "__main__":
       runner = pyperf.Runner()
       random.seed(0)
       for size in (10, 1_000, 100_000):
           data = [random.random() for _ in range(size)]
           runner.bench_func(f"sorted[{size}]", sorted, data)

:meth:`bench_func() <pyperf:Runner.bench_func>` calls the function once per
loop, and the cost of that call is part of the result. For finer control, use
:meth:`bench_time_func() <pyperf:Runner.bench_time_func>`:

.. code-block:: python

   import random
   import time

   import pyperf


   def bench_sorted(loops, data):
       t0 = time.perf_counter()
       for _ in range(loops):
           sorted(data)
       return time.perf_counter() - t0


   if __name__ == "__main__":
       runner = pyperf.Runner()
       random.seed(0)
       for size in (10, 1_000, 100_000):
           data = [random.random() for _ in range(size)]
           runner.bench_time_func(f"sorted[{size}]", bench_sorted, data)

Run the script with both interpreters and save the results in two files:

.. code-block:: console

   $ /path/to/ref/python bench.py -o ref.json
   $ /path/to/patch/python bench.py -o patch.json

When writing a benchmark:

* Benchmark the function that users call, not only the part that was changed,
  and include the cases that the change could slow down.
* When the code paths depend on the input, consider random inputs of various
  sizes.
* Use realistic inputs (a list containing the same value 100,000 times is
  not).

.. _benchmarking-import:

Measure import time
-------------------

To measure the time taken by an import itself, use
:option:`-X importtime <python:-X>`. It reports the time spent in each
imported module, so it also shows which dependency is expensive:

.. code-block:: console

   $ ./python -X importtime -c 'import gettext'

To measure the whole process, including the startup of the interpreter, use
`hyperfine <https://github.com/sharkdp/hyperfine>`__ and compare the two
interpreters:

.. code-block:: console

   $ hyperfine --warmup 8 "./python -c 'import gettext'"

.. _benchmarking-macro:

Run the pyperformance suite
---------------------------

Changes in the interpreter (such as the evaluation loop, the memory allocator,
the garbage collector or a builtin type) should be benchmarked with
:pypi:`pyperformance`. Install it with any Python, then
:doc:`run it <pyperformance:usage>` against each interpreter:

.. code-block:: console

   $ python3 -m pip install pyperformance
   $ python3 -m pyperformance run --python=/path/to/ref/python -o ref.json
   $ python3 -m pyperformance run --python=/path/to/patch/python -o patch.json

.. note::

   The full suite takes a long time to run. Use ``-b`` to run only some
   :doc:`benchmarks <pyperformance:benchmarks>`, and
   ``python3 -m pyperformance list`` to list them.


.. _benchmarking-compare:

Compare and report results
==========================

The files written by ``pyperf`` and ``pyperformance`` for the two interpreters
are compared with :ref:`pyperf compare_to <pyperf:compare_to_cmd>`:

.. code-block:: console

   $ python3 -m pyperf compare_to ref.json patch.json --table
   +----------------+---------+-----------------------+
   | Benchmark      | ref     | patch                 |
   +================+=========+=======================+
   | sorted[1000]   | 20.1 us | 17.9 us: 1.12x faster |
   +----------------+---------+-----------------------+
   | sorted[100000] | 6.35 ms | 5.21 ms: 1.22x faster |
   +----------------+---------+-----------------------+
   | Geometric mean | (ref)   | 1.11x faster          |
   +----------------+---------+-----------------------+

   Benchmark hidden because not significant (1): sorted[10]

When posting results, include:

* the ``configure`` options,
* the operating system and the architecture,
* the table printed by ``pyperf compare_to``, and
* the benchmark script, in a ``<details>`` block.

The following template can be copied and filled in:

.. code-block:: markdown

   ### Benchmarks

   - Configure options: `<options>`
   - Platform: <operating system and architecture>

   ```text
   <table printed by pyperf compare_to>
   ```

   <details>
   <summary>Benchmark script</summary>

   ```python
   <script>
   ```

   </details>


.. _benchmarking-stable:

Get stable results
==================

:ref:`pyperf check <pyperf:check_cmd>` tells whether a result is unstable. To
reduce the noise with ``pyperf`` or ``pyperformance``:

* On Linux, run :ref:`pyperf system tune <pyperf:system_cmd>` as root before
  the benchmarks and :ref:`pyperf system reset <pyperf:system_cmd>` after
  them.
* Pin the benchmark to some CPUs with :ref:`--affinity <pyperf:pin-cpu>`.
* Use ``--rigorous`` to run more processes. ``--fast`` runs fewer and is only
  good for a first look.
