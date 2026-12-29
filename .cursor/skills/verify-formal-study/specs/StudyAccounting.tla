---------------------------- MODULE StudyAccounting ----------------------------
(*
  Melha study-time model.

  Code map:
  - createStudyActivityTracker in src/hooks/studyActivityTracker.ts
  - recordStudySeconds in src/hooks/useAppModel.ts and src/lib/persistence.ts
  - persistPendingCourseState / flushCourseState in src/hooks/useAppModel.ts
  - write_course_state in src-tauri/src/commands/course.rs

  One Tick is one eligible second. Terminal wins over video, matching
  createStudyActivityTracker. A late record from another course is ignored,
  matching recordStudySeconds.

  DailyMatchesCourses is an in-memory invariant: credited daily seconds
  equal the sum of course records. DurableConfigLags is the persistence
  guarantee: the queued config write captures the in-memory total when the
  turn starts, so disk may lag but must never exceed that in-memory total.
  The implementation keeps a single latest-snapshot queue, so this model
  allows only one config write at a time.

  persistPendingCourseState queues each persist turn on one promise chain.
  A turn starts write_course_state only after the previous turn finishes,
  then writes the latest pending snapshot. StartWrite therefore requires
  inflight = {}. The write captures pendingValue at the moment the turn
  begins the write, matching writeLatestPendingSnapshot. FinishWrite always
  applies that captured value. The implementation does not drop a finished
  write by generation.
*)
EXTENDS Integers, FiniteSets

CONSTANTS Courses, MaxSeconds, CheckCourseGuard

ASSUME Courses = {"A", "B"}
ASSUME MaxSeconds \in 1..3
ASSUME CheckCourseGuard \in BOOLEAN

VARIABLES
  current,          \* current course or "none"
  video,            \* video activity flag
  terminal,         \* terminal activity flag
  eligible,         \* window visible and focused
  recorded,         \* in-memory seconds by course
  pendingCourse,    \* course of the pending snapshot
  pendingValue,     \* pending study seconds
  disk,             \* persisted seconds by course
  inflight,         \* at most one write [course, value, seq]
  nextSeq,
  elapsed,          \* ghost eligible seconds by course
  diskSeq,          \* sequence number of the value currently on disk
  startedSeq,       \* highest write sequence started for a course
  daily,            \* application-wide credited seconds, in memory
  configBusy,       \* one queued global-config write
  configSnap,       \* snapshot captured when the queued write starts
  configDisk        \* durable application-wide seconds

vars == <<current, video, terminal, eligible, recorded, pendingCourse,
          pendingValue, disk, inflight, nextSeq, elapsed, diskSeq, startedSeq,
          daily, configBusy, configSnap, configDisk>>

NoCourse == "none"

Init ==
  /\ current = NoCourse
  /\ video = FALSE
  /\ terminal = FALSE
  /\ eligible = TRUE
  /\ recorded = [c \in Courses |-> 0]
  /\ pendingCourse = NoCourse
  /\ pendingValue = 0
  /\ disk = [c \in Courses |-> 0]
  /\ inflight = {}
  /\ nextSeq = 1
  /\ elapsed = [c \in Courses |-> 0]
  /\ diskSeq = [c \in Courses |-> 0]
  /\ startedSeq = [c \in Courses |-> 0]
  /\ daily = 0
  /\ configBusy = FALSE
  /\ configSnap = 0
  /\ configDisk = 0

ActiveSource ==
  IF terminal THEN "terminal"
  ELSE IF video THEN "video"
  ELSE "none"

Open(c) ==
  /\ c \in Courses
  /\ inflight = {}
  /\ current' = c
  /\ pendingCourse' = c
  /\ pendingValue' = recorded[c]
  /\ UNCHANGED <<video, terminal, eligible, recorded, disk, inflight, nextSeq, elapsed, diskSeq, startedSeq, daily, configBusy, configSnap, configDisk>>

SetVideo(flag) ==
  /\ flag \in BOOLEAN
  /\ video' = flag
  /\ UNCHANGED <<current, terminal, eligible, recorded, pendingCourse, pendingValue,
                 disk, inflight, nextSeq, elapsed, diskSeq, startedSeq, daily, configBusy, configSnap, configDisk>>

SetTerminal(flag) ==
  /\ flag \in BOOLEAN
  /\ terminal' = flag
  /\ UNCHANGED <<current, video, eligible, recorded, pendingCourse, pendingValue,
                 disk, inflight, nextSeq, elapsed, diskSeq, startedSeq, daily, configBusy, configSnap, configDisk>>

SetEligible(flag) ==
  /\ flag \in BOOLEAN
  /\ eligible' = flag
  /\ UNCHANGED <<current, video, terminal, recorded, pendingCourse, pendingValue,
                 disk, inflight, nextSeq, elapsed, diskSeq, startedSeq, daily, configBusy, configSnap, configDisk>>

Tick ==
  /\ current \in Courses
  /\ eligible
  /\ ActiveSource # "none"
  /\ recorded[current] < MaxSeconds
  /\ recorded' = [recorded EXCEPT ![current] = @ + 1]
  /\ elapsed' = [elapsed EXCEPT ![current] = @ + 1]
  /\ pendingCourse' = current
  /\ pendingValue' = recorded[current] + 1
  /\ daily' = daily + 1
  /\ UNCHANGED <<current, video, terminal, eligible, disk, inflight, nextSeq, diskSeq, startedSeq, configBusy, configSnap, configDisk>>

LateRecord(c) ==
  /\ c \in Courses
  /\ current \in Courses
  /\ c # current
  /\ recorded[c] < MaxSeconds
  /\ IF CheckCourseGuard
        THEN UNCHANGED vars
        ELSE /\ recorded' = [recorded EXCEPT ![c] = @ + 1]
             /\ daily' = daily + 1
             /\ UNCHANGED <<current, video, terminal, eligible, pendingCourse,
                            pendingValue, disk, inflight, nextSeq, elapsed, diskSeq, startedSeq, configBusy, configSnap, configDisk>>

StartWrite ==
  /\ pendingCourse \in Courses
  /\ inflight = {}
  /\ nextSeq <= 4
  /\ inflight' = {[course |-> pendingCourse, value |-> pendingValue, seq |-> nextSeq]}
  /\ nextSeq' = nextSeq + 1
  /\ startedSeq' = [startedSeq EXCEPT ![pendingCourse] = nextSeq]
  /\ UNCHANGED <<current, video, terminal, eligible, recorded, pendingCourse,
                 pendingValue, disk, elapsed, diskSeq, daily, configBusy, configSnap, configDisk>>

FinishWrite(w) ==
  /\ w \in inflight
  /\ disk' = [disk EXCEPT ![w.course] = w.value]
  /\ diskSeq' = [diskSeq EXCEPT ![w.course] = w.seq]
  /\ inflight' = inflight \ {w}
  /\ UNCHANGED <<current, video, terminal, eligible, recorded, pendingCourse,
                 pendingValue, nextSeq, elapsed, startedSeq, daily, configBusy, configSnap, configDisk>>

StartConfig ==
  /\ ~configBusy
  /\ configBusy' = TRUE
  /\ configSnap' = daily
  /\ UNCHANGED <<current, video, terminal, eligible, recorded, pendingCourse,
                 pendingValue, disk, inflight, nextSeq, elapsed, diskSeq, startedSeq,
                 daily, configDisk>>

FinishConfig ==
  /\ configBusy
  /\ configDisk' = configSnap
  /\ configBusy' = FALSE
  /\ UNCHANGED <<current, video, terminal, eligible, recorded, pendingCourse,
                 pendingValue, disk, inflight, nextSeq, elapsed, diskSeq, startedSeq,
                 daily, configSnap>>

Next ==
  \/ \E c \in Courses : Open(c)
  \/ \E flag \in BOOLEAN : SetVideo(flag)
  \/ \E flag \in BOOLEAN : SetTerminal(flag)
  \/ \E flag \in BOOLEAN : SetEligible(flag)
  \/ Tick
  \/ \E c \in Courses : LateRecord(c)
  \/ StartWrite
  \/ \E w \in inflight : FinishWrite(w)
  \/ StartConfig
  \/ FinishConfig

Spec == Init /\ [][Next]_vars

NoDuplicateCredit ==
  \A c \in Courses : recorded[c] <= elapsed[c]

CourseIsolation ==
  \A c \in Courses :
    current # c => recorded[c] <= elapsed[c]

NoStaleOverwrite ==
  \A c \in Courses :
    inflight = {} => diskSeq[c] = startedSeq[c]

DailyMatchesCourses ==
  daily = recorded["A"] + recorded["B"]

DurableConfigLags ==
  /\ configDisk <= daily
  /\ configSnap <= daily
  /\ configBusy => configDisk <= configSnap

=============================================================================
