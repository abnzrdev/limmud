import { useState } from "react";
import { Tags } from "lucide-react";
import { normalizeTags, tagTone } from "../../lib/lessonTags";
import { StudyDialog } from "../layout/StudyDialog";

export function TagBadges({ tags }: { tags: string[] }) {
  return (
    <span className="lesson-tags">
      {tags.map((tag) => (
        <span key={tag} className={`lesson-tag lesson-tag--${tagTone(tag)}`} title={tag}>
          {tag}
        </span>
      ))}
    </span>
  );
}

export function LessonTagEditor({
  tags,
  onSave,
}: {
  tags: string[];
  onSave: (tags: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="quiet-icon"
        title="Edit lesson tags"
        aria-label="Edit lesson tags"
        onClick={() => setOpen(true)}
      >
        <Tags aria-hidden="true" />
      </button>
      <StudyDialog
        open={open}
        onOpenChange={setOpen}
        title="Lesson tags"
        description="Add up to eight tags, separated by commas. Colors are assigned automatically."
      >
        <form
          className="lesson-tag-form"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            onSave(normalizeTags(String(data.get("tags") ?? "").split(",")));
            setOpen(false);
          }}
        >
          <label>
            Tags
            <input
              name="tags"
              defaultValue={tags.join(", ")}
              maxLength={256}
              placeholder="python, practice, review"
            />
          </label>
          <button className="button-primary" type="submit">
            Save tags
          </button>
        </form>
      </StudyDialog>
    </>
  );
}
