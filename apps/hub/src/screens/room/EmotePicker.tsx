import { IconMoodOff, IconMoodSmile } from '@tabler/icons-react';
import { EMOTE_COOLDOWN_MS, type EmoteId } from '@xomdao/shared/client';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon, Toggle, toast } from '../../kit/index.js';
import { hub } from '../../net/hub.js';
import { emotesHidden, useEmotesHidden } from '../../settings/emotes.js';
import { playSound } from '../../sound/index.js';
import styles from './EmotePicker.module.css';
import { EMOTES } from './emotes.js';

export interface EmotePickerProps {
  /** The panel opened or closed; also told `false` when the button goes away. */
  onOpenChange(open: boolean): void;
}

/**
 * The corner's emote button and its panel: a tap on an emote sends it and closes the panel, and the
 * next one waits out the cooldown. The switch hides the others' emotes on this device.
 */
export function EmotePicker({ onOpenChange }: EmotePickerProps) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const hidden = useEmotesHidden();
  const [cooling, setCooling] = useState(false);
  const changed = useRef(onOpenChange);
  changed.current = onOpenChange;
  useEffect(() => () => changed.current(false), []);

  useEffect(() => {
    if (!cooling) return;
    const timer = setTimeout(() => setCooling(false), EMOTE_COOLDOWN_MS);
    return () => clearTimeout(timer);
  }, [cooling]);

  const send = (emote: EmoteId) => {
    playSound('click');
    setCooling(true);
    panel.current?.hidePopover();
    hub.request('room:emote', { emote }).catch((err: Error) => toast(err.message, 'warning'));
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        aria-label="Biểu cảm"
        aria-haspopup="dialog"
        popoverTarget={id}
        onClick={() => playSound('click')}
      >
        <Icon icon={hidden ? IconMoodOff : IconMoodSmile} />
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="dialog"
        aria-label="Biểu cảm"
        className={`${styles.panel} glass cut-br`}
        data-picker
        onToggle={(e) => {
          const open = e.nativeEvent.newState === 'open';
          trigger.current?.setAttribute('aria-expanded', String(open));
          changed.current(open);
        }}
      >
        <div className={styles.emotes}>
          {EMOTES.map(({ id: emote, words, still }) => (
            <button
              key={emote}
              type="button"
              className={styles.emote}
              disabled={cooling}
              onClick={() => send(emote)}
            >
              <img src={still} alt="" width={40} height={40} draggable={false} />
              <span>{words}</span>
            </button>
          ))}
        </div>
        <Toggle
          label="Ẩn biểu cảm người khác"
          checked={hidden}
          onChange={(on) => emotesHidden.set(on)}
        />
      </div>
    </>
  );
}
