import type { TargetedSubmitEvent } from 'preact';
import { useState } from 'preact/hooks';

interface Props {
  options: string[];
  picked: string[];
  max: number;
  addLabel: string;
  onChange: (picked: string[]) => void;
}

export function Picker({ options, picked, max, addLabel, onChange }: Props) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  // Names stay listed after being unpicked, so a slip does not mean typing again.
  const [added, setAdded] = useState(() => picked.filter((item) => !options.includes(item)));
  const all = [...options, ...added];
  const full = picked.length >= max;

  function add(event: TargetedSubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = name.trim();
    if (typed) {
      const existing = all.find((item) => item.toLowerCase() === typed.toLowerCase());
      if (!existing) setAdded([...added, typed]);
      const item = existing ?? typed;
      if (!picked.includes(item)) onChange([...picked, item]);
    }
    setName('');
    setAdding(false);
  }

  return (
    <>
      <div class="chips">
        {all.map((item) => {
          const on = picked.includes(item);
          return (
            <button
              key={item}
              type="button"
              class="chip"
              aria-pressed={on}
              disabled={full && !on}
              onClick={() => onChange(on ? picked.filter((other) => other !== item) : [...picked, item])}
            >
              {item}
            </button>
          );
        })}
        {!adding && (
          <button type="button" class="chip add" disabled={full} onClick={() => setAdding(true)}>
            {addLabel}
          </button>
        )}
      </div>
      {adding && (
        <form class="add-form" onSubmit={add}>
          <input
            ref={(input) => input?.focus()}
            aria-label={addLabel}
            maxLength={20}
            autocomplete="off"
            value={name}
            onInput={(event) => setName(event.currentTarget.value)}
          />
          <button type="submit">Add</button>
        </form>
      )}
      <p class="count" role="status">
        {picked.length} of {max} picked
      </p>
    </>
  );
}
