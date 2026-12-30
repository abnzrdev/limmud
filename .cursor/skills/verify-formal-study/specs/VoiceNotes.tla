---------------------------- MODULE VoiceNotes ----------------------------
EXTENDS Naturals, Sequences
CONSTANT CheckFresh
VARIABLES lesson, epoch, phase, requests, draft, accepted, appended
vars == <<lesson, epoch, phase, requests, draft, accepted, appended>>
Lessons == {"A", "B"}
Request == [id : 1..4, target : Lessons]
Empty == [id |-> 0, target |-> "A"]
Init ==
  /\ lesson = "A" /\ epoch = 0 /\ phase = "idle"
  /\ requests = {} /\ draft = Empty /\ accepted = {} /\ appended = <<>>
Start ==
  /\ phase = "idle" /\ epoch < 4
  /\ epoch' = epoch + 1 /\ phase' = "recording"
  /\ UNCHANGED <<lesson, requests, draft, accepted, appended>>
Stop ==
  /\ phase = "recording" /\ phase' = "waiting"
  /\ requests' = requests \cup {[id |-> epoch, target |-> lesson]}
  /\ UNCHANGED <<lesson, epoch, draft, accepted, appended>>
Invalidate ==
  /\ lesson' \in Lessons /\ phase' = "idle" /\ draft' = Empty
  /\ UNCHANGED <<epoch, requests, accepted, appended>>
Deliver(r) ==
  /\ r \in requests
  /\ (~CheckFresh \/ (phase = "waiting" /\ r.id = epoch /\ r.target = lesson))
  /\ draft' = r /\ phase' = "draft"
  /\ UNCHANGED <<lesson, epoch, requests, accepted, appended>>
Accept ==
  /\ phase = "draft"
  /\ accepted' = accepted \cup {draft}
  /\ appended' = Append(appended, [id |-> draft.id, target |-> lesson])
  /\ draft' = Empty /\ phase' = "idle"
  /\ UNCHANGED <<lesson, epoch, requests>>
Next == Start \/ Stop \/ Invalidate \/ Accept \/ (\E r \in Request : Deliver(r))
Spec == Init /\ [][Next]_vars
FreshDraft == phase = "draft" => draft.id = epoch /\ draft.target = lesson
OnlyAccepted == \A i \in 1..Len(appended) : appended[i] \in accepted
Once == \A i,j \in 1..Len(appended) : i # j => appended[i].id # appended[j].id
=============================================================================
