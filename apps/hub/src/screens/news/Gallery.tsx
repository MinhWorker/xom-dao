import { useRef, useState } from 'react';
import { pictureUrl } from '../../news/index.js';
import type { NewsPicture } from '../../news/news.js';
import { prefersReducedMotion } from '../../settings/graphics.js';
import { playSound } from '../../sound/index.js';
import styles from './Gallery.module.css';

/** One picture, or several as slanted strips side by side. */
function Picture({ picture }: { picture: NewsPicture }) {
  const { files, alt } = picture;
  if (files.length === 1) {
    return (
      <img
        src={pictureUrl(files[0])}
        alt={alt}
        width={1280}
        height={720}
        loading="lazy"
        decoding="async"
        draggable={false}
      />
    );
  }
  return (
    <div className={styles.strips} role="img" aria-label={alt}>
      {files.map((file) => (
        <span key={file}>
          <img src={pictureUrl(file)} alt="" loading="lazy" decoding="async" draggable={false} />
        </span>
      ))}
    </div>
  );
}

/** An entry's pictures on a native scroll-snap track, with a dot for each when there are several. */
export function Gallery({ pictures, label }: { pictures: readonly NewsPicture[]; label: string }) {
  const track = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(0);
  const several = pictures.length > 1;

  const show = (index: number) => {
    const el = track.current;
    playSound('click');
    el?.scrollTo({
      left: index * el.clientWidth,
      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    });
  };

  return (
    <div className={styles.gallery}>
      <section
        ref={track}
        className={styles.track}
        aria-label={`Ảnh ${label}`}
        tabIndex={several ? 0 : undefined}
        onScroll={({ currentTarget: el }) => setCurrent(Math.round(el.scrollLeft / el.clientWidth))}
      >
        {pictures.map((picture) => (
          <Picture key={picture.files.join()} picture={picture} />
        ))}
      </section>
      {several && (
        <div className={styles.dots}>
          {pictures.map((picture, i) => (
            <button
              key={picture.files.join()}
              type="button"
              className={styles.dot}
              aria-label={`Ảnh ${i + 1}: ${picture.alt}`}
              aria-current={i === current || undefined}
              onClick={() => show(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
