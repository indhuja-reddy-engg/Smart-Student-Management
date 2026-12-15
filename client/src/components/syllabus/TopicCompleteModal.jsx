import { useState } from 'react';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import Textarea from '../ui/Textarea';
import { completeSyllabusTopic } from '../../api/syllabus.api';
import { useToast } from '../../context/toastStore';
import { formatDate } from '../../lib/format';
import { statusLabel, statusVariant } from '../../lib/syllabus';

/**
 * Confirms a topic as taught. The server stores the completion date, the
 * signed-in faculty member and the optional note. The note can be left empty.
 */
export default function TopicCompleteModal({ topic, onClose, onCompleted }) {
  const { success, error: toastError } = useToast();
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // The parent gives this component a new key per topic, so the form starts
  // empty each time it opens.
  if (!topic) return null;

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');

    try {
      await completeSyllabusTopic(topic.syllabusId, topic.id, {
        completed: true,
        completionNote: note.trim(),
      });
      success(`Marked "${topic.title}" as completed`);
      onCompleted?.();
      onClose?.();
    } catch (submitError) {
      setFormError(submitError.message);
      toastError(submitError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Mark topic completed"
      description="The completion date and your faculty name are saved with this topic."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button form="topic-complete-form" type="submit" loading={saving}>
            Mark completed
          </Button>
        </>
      }
    >
      <form id="topic-complete-form" onSubmit={submit} className="space-y-4">
        {formError && (
          <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">{formError}</p>
        )}

        <div className="rounded-md border border-line bg-canvas/60 px-3 py-3">
          <p className="eyebrow">
            {topic.course?.code} · Unit {topic.unitNumber}
          </p>
          <p className="mt-1 font-medium text-navy-900">{topic.title}</p>
          <p className="mt-1 text-xs text-muted">
            {topic.unitTitle} · planned for {formatDate(topic.plannedDate)}
          </p>
          <div className="mt-2">
            <Badge variant={statusVariant(topic.status)} size="sm" dot>
              {statusLabel(topic.status)}
            </Badge>
          </div>
        </div>

        <Textarea
          label="Teaching completion note"
          hint="Optional. A short note on how the topic was taught."
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="Covered all sub-topics with worked examples."
        />
      </form>
    </Modal>
  );
}
