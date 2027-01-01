.. _labels:
.. _gh-labels:

=============
GitHub labels
=============

Triagers, core developers and bots can add labels on GitHub
to categorize issues and pull requests.
Many labels are shared for both use cases, while some are dedicated
only to one. Below is a possibly inexhaustive list, but it should get
you going. For a full list, see `here <https://github.com/python/cpython/issues/labels>`__.


.. _general-purpose-labels:
.. _Type:
.. _labels-type:

Type labels
===========

These labels are used to specify the type of issue:

* :gh-label:`type-bug`: for unexpected behaviors, bugs, or exceptions
  (not hard crashes).
* :gh-label:`type-crash`: for hard crashes of the interpreter, possibly with a
  core dump.
* :gh-label:`type-feature`: for feature requests or enhancements.
  Feature requests do not need :ref:`version labels <Version labels>`;
  it is implicit that features are added to the ``main`` branch only,
  except for some :ref:`exceptional cases <exceptional-version-labels>`.
  The `Ideas Discourse category`_ can be used to discuss enhancements
  before filing an issue.
* :gh-label:`type-refactor`: for general code refactoring that
  does not change user-facing behaviour.
* :gh-label:`type-security`: for security issues.
  See also `Reporting security issues in Python`_.


.. _Component:
.. _labels-component:

Component labels
================

These labels are mostly used to specify which :ref:`part of the codebase
<build_directory_structure>` is affected by the issue/PR:

* :gh-label:`stdlib`: for standard library modules in the :cpy-file:`Lib`
  directory (written in Python).
* :gh-label:`extension-modules`: for standard library modules in the
  :cpy-file:`Modules` directory (written in C).
* :gh-label:`interpreter-core`: for changes related to the interpreter core in
  the :cpy-file:`Objects`, :cpy-file:`Python`, :cpy-file:`Grammar`,
  and :cpy-file:`Parser` dirs (written mostly in C).
* :gh-label:`docs`: for documentation in the :cpy-file:`Doc` directory
  (written in :ref:`reStructuredText <markup>`), docstrings, and code comments.
* :gh-label:`tests`: for tests in the :cpy-file:`Lib/test` directory
  (written in Python) and other changes related to tests, :mod:`unittest`,
  or :mod:`doctest`.

OS labels
=========

These labels are used to specify which operating systems are affected.
Since most issues either affect all systems or are specific to Unix,
we don't have a dedicated Unix label.

* :gh-label:`OS-android`
* :gh-label:`OS-freebsd`
* :gh-label:`OS-ios`
* :gh-label:`OS-linux`
* :gh-label:`OS-windows`

Use the :gh-label:`OS-unsupported` label for issues on platforms outside the
support tiers defined in :pep:`11`. Applying this label adds the issue to
`a GitHub project <https://github.com/orgs/python/projects/27/views/1>`__ where
it can be categorized further.
See also the :ref:`Platform experts list <platform-experts>`.

.. _Expert labels:
.. _Topic labels:

Topic labels
============

These labels are used to denote the specific topic area, if any, of
the issue/PR.  This includes both specific modules/packages and generic
interest areas.

Adding these labels is also a way to notify the relevant experts, since
they are encouraged to subscribe to them.  Depending on the label,
this might also automatically add the issue to a GitHub project.

You can see the `full list of topic labels on GitHub
<https://github.com/python/cpython/labels?q=topic>`__.


.. _Version labels:

Version labels
==============

These labels are used to indicate which versions of Python are affected.
The available version labels (with the form :samp:`3.{N}`) are updated
whenever new feature releases are created or retired.

Recommendations
---------------

- For security issues, add the :gh-label:`type-security` label and
  the affected version labels. This makes the issue stand out.

- For non-security issues affecting *all* bugfix branches, only add
  the :gh-label:`type-bug` label as knowing which versions are affected
  does not give more information.

- Labels for end-of-life versions should be removed when possible but there is
  no need to explicitly go through old issues to remove such labels.

- Otherwise, add the corresponding version labels and remember to
  update them when the latest feature version is released.

See also :ref:`the branch status page <branchstatus>`
for a list of active branches.

.. _exceptional-version-labels:

Exceptional version labels for features
---------------------------------------

While features should not have a version label, there are a few exceptional
cases subject to the release manager approval:

- If we are currently in the *beta* period of :samp:`3.{N}.0` and
  if a feature was implemented in its *alpha* period but requires a
  non-trivial extension (hence a new *feature* issue), this new
  feature issue is given the :samp:`3.{N}` label as the latest
  version under development would now be :samp:`3.{N+1}.0a1`.

  To indicate that the labelling is correct and the extension is
  approved, the :gh-label:`triaged` label can also be applied.


.. _Keywords:
.. _Other:
.. _Priority:
.. _labels-other:

Other labels
============

* Use :gh-label:`AI-guidelines-not-met` for a clearly low-effort
  AI-assisted submission where you think the author is unlikely to engage with
  feedback. Also use it for an AI-assisted PR addressing an :gh-label:`easy`
  issue. The bot links to the :ref:`guidelines for using AI tools
  <ai-tools>` and closes the issue or PR. See the :ref:`triage team's guidance
  on applying the AI policy labels <triage-ai-labels>`.
* Use :gh-label:`AI-needs-explanation` when you have concerns
  about AI-assisted work and think the author is likely to engage with feedback.
  The bot posts a reminder and leaves the issue or PR open. See the
  :ref:`triage team's guidance on applying the AI policy labels
  <triage-ai-labels>`.
* :gh-label:`build`/:gh-label:`performance`: for issues related
  to the build process or performance, respectively.
* :gh-label:`easy`: for straightforward issues reserved for contributors
  working without AI assistance (see :ref:`ai-tools`).
* :gh-label:`infra`: for issues related to the infrastructure of the
  project (for example, GitHub Actions, dependabot, the buildbots).
* :gh-label:`invalid`: for marking spam issues/PRs.
* :gh-label:`pending`: for issues/PRs that will be closed unless further
  feedback is provided.
* :gh-label:`release-blocker`/:gh-label:`deferred-blocker`: for issues/PRs
  that, unless fixed, will hold the current or next release respectively.
  Triagers may set these labels for issues that must be fixed before a release,
  and the :ref:`branch's release manager <branchstatus>`
  will review them and determine if they indeed qualify,
  removing or retaining the label as appropriate.
* :gh-label:`sprint`: for easier filtering of issues/PRs being worked on
  during official sprints.
* :gh-label:`stale`: for issues/PRs that have been inactive for a while.
* :gh-label:`triaged`: for issues that have been accepted as valid by a triager.


.. _GitHub Labels for PRs:
.. _github-pr-labels:

Labels specific to PRs
======================

The following labels only apply to :ref:`Pull Requests <pullrequest>`.
They are either set automatically by bots, or added by humans
to trigger specific bot behaviors.

* :gh-label:`DO-NOT-MERGE`: for PRs that shouldn't be merged in their current
  state.  It also prevents `miss-islington`_ from being able to automatically
  merge the PR.
* :gh-label:`needs backport to bugfix branches <needs%20backport%20to%20bugfix%20branches>`
  and :gh-label:`needs backport to all branches <needs%20backport%20to%20all%20branches>`:
  used to indicate that the PR should be backported to
  all :ref:`bugfix <maintbranch>` branches
  (including a prerelease branch in beta or release candidate phase),
  or to all bugfix and :ref:`security <secbranch>` branches.
  When the PR is merged, `bedevere`_ replaces them with the matching
  :samp:`needs backport to {X.Y}` labels.
  The branches are chosen at merge time, not when the label was added,
  so the label stays correct if a branch changes status while the PR is open.
  Adding one of these labels to an already merged PR expands it straight away.
* :samp:`needs backport to {X.Y}`: used to indicate a specific branch the PR
  should be backported to, when the labels above don't fit.
  Once the PR is merged, ``miss-islington`` will
  automatically attempt to create backport PRs for the versions indicated
  by these labels.
  See also :ref:`the status of the Python branches <branchstatus>` for a list
  of branches and the type of PRs that can be backported to them.
* :gh-label:`skip issue <skip%20issue>`: for trivial changes (such as
  typo fixes, comment
  changes, and section rephrases) that don't require a corresponding issue.
* :gh-label:`skip news <skip%20news>`: for PRs that don't need a NEWS entry.
  The :ref:`news-entry` section covers in details in which cases the NEWS entry
  can be skipped.
* :gh-label:`🔨 test-with-buildbots <%3Ahammer%3A%20test-with-buildbots>`: used
  to test the latest commit with the :ref:`buildbot fleet <buildbots>` whenever
  more testing is required before merging.  This may take multiple hours to
  complete.
* :gh-label:`🔨 test-with-refleak-buildbots <%3Ahammer%3A%20test-with-refleak-buildbots>`:
  Run the reference leak buildbots on the latest commit. Useful for when the
  code might be leaky.
* :samp:`awaiting {action}`: these labels are applied and used by `bedevere`_
  to indicate the stage of a PR and should not be applied manually.


.. _Reporting security issues in Python: https://www.python.org/dev/security/
.. _Ideas Discourse category: https://discuss.python.org/c/ideas/6
.. _miss-islington: https://github.com/python/miss-islington
.. _bedevere: https://github.com/python/bedevere/#pr-state-machine
