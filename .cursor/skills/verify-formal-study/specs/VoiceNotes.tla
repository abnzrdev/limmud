---------------------------- MODULE VoiceNotes ----------------------------
EXTENDS Naturals
CONSTANT CheckFresh
VARIABLES lesson, lang, epoch, phase, jobs, overlay, finalized, saved
vars == <<lesson, lang, epoch, phase, jobs, overlay, finalized, saved>>
Lessons == {"A", "B"}
Languages == {"en", "ru", "am", "auto"}
Job == [id : 1..2, note : Lessons, language : Languages, kind : {"preview", "final"}]
Current(kind) == [id |-> epoch, note |-> lesson, language |-> lang, kind |-> kind]
Init ==
  /\ lesson = "A" /\ lang = "en" /\ epoch = 0 /\ phase = "idle"
  /\ jobs = {} /\ overlay = {} /\ finalized = {} /\ saved = {}
Start ==
  /\ phase = "idle" /\ epoch < 2
  /\ epoch' = epoch + 1 /\ phase' = "recording"
  /\ UNCHANGED <<lesson, lang, jobs, overlay, finalized, saved>>
Preview ==
  /\ phase = "recording" /\ jobs' = jobs \cup {Current("preview")}
  /\ UNCHANGED <<lesson, lang, epoch, phase, overlay, finalized, saved>>
Stop ==
  /\ phase = "recording" /\ phase' = "finalizing"
  /\ jobs' = jobs \cup {Current("final")}
  /\ UNCHANGED <<lesson, lang, epoch, overlay, finalized, saved>>
Cancel ==
  /\ phase # "idle" /\ phase' = "idle" /\ overlay' = {}
  /\ lesson' \in Lessons
  /\ UNCHANGED <<lang, epoch, jobs, finalized, saved>>
SwitchLanguage ==
  /\ phase = "recording" /\ epoch < 2
  /\ lang' \in Languages \ {lang} /\ epoch' = epoch + 1 /\ overlay' = {}
  /\ UNCHANGED <<lesson, phase, jobs, finalized, saved>>
Deliver(r) ==
  /\ r \in jobs
  /\ (~CheckFresh \/
        (r = Current(r.kind) /\
          IF r.kind = "preview" THEN phase = "recording" ELSE phase = "finalizing"))
  /\ jobs' = jobs \ {r}
  /\ IF r.kind = "preview"
        THEN /\ overlay' = {r} /\ UNCHANGED <<phase, finalized>>
        ELSE /\ overlay' = {} /\ phase' = "idle"
             /\ finalized' = finalized \cup {r}
  /\ UNCHANGED <<lesson, lang, epoch, saved>>
Save ==
  /\ saved' = saved \cup {r \in finalized : r.note = lesson}
  /\ UNCHANGED <<lesson, lang, epoch, phase, jobs, overlay, finalized>>
Next == Start \/ Preview \/ Stop \/ Cancel \/ SwitchLanguage \/ Save \/ (\E r \in Job : Deliver(r))
Spec == Init /\ [][Next]_vars
FreshDraft == overlay = {} \/ (phase # "idle" /\ overlay = {Current("preview")})
OnlyAccepted == saved \subseteq finalized /\ \A r \in finalized : r.kind = "final"
Once == \A a,b \in finalized : a.id = b.id => a = b
=============================================================================
