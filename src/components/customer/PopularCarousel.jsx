import { useRef, useState } from "react";
import Icon from "../icons/Icon.jsx";
import SafeImg from "../common/SafeImg.jsx";
import { money } from "../../utils/format.js";

// Cards more than this many steps from the centre are hidden, so a card
// wrapping from one end to the other travels while invisible.
const VISIBLE_RANGE = 2;

function offsetFor(index, active, count) {
  let o = (index - active) % count;
  if (o > count / 2) o -= count;
  if (o < -count / 2) o += count;
  return o;
}

function transformFor(o) {
  if (o === 0) return "translate(-50%, -50%) scale(1)";
  const sign = o > 0 ? 1 : -1;
  const steps = Math.abs(o) - 1;
  // Side cards are full-size cards scaled by --s, so their on-screen width is --cw * --s.
  return `translate(calc(-50% + ${sign} * (var(--cw) / 2 + var(--gap) + var(--cw) * var(--s) / 2 + ${steps} * (var(--cw) * var(--s) + var(--gap)))), -50%) scale(var(--s))`;
}

export default function PopularCarousel({ items, onOrder }) {
  const [active, setActive] = useState(0);
  const touchX = useRef(null);
  const count = items.length;

  const move = (dir) => setActive((a) => (a + dir + count) % count);

  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 40) move(dx < 0 ? 1 : -1);
    touchX.current = null;
  };

  return (
    <div className="pop-carousel">
      <div className="pop-track" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {items.map((item, i) => {
          const o = offsetFor(i, active, count);
          const isCenter = o === 0;
          const hidden = Math.abs(o) > VISIBLE_RANGE;
          return (
            <article
              key={item.id}
              className={`pop-card${isCenter ? " is-center" : ""}`}
              style={{ transform: transformFor(o), zIndex: 10 - Math.abs(o) }}
              aria-hidden={hidden}
              data-hidden={hidden || undefined}
              onClick={isCenter || hidden ? undefined : () => setActive(i)}
            >
              <SafeImg src={item.image} alt={item.name} />
              <div className="pop-shade" />
              <div className="pop-body">
                <span className="pop-cat">{item.category}</span>
                <h3>{item.name}</h3>
                <p>{item.desc}</p>
                <div className="pop-foot">
                  <span className="pop-price">{money(item.price)}</span>
                  {isCenter && (
                    <button className="pop-order" onClick={onOrder}>
                      Order now <Icon name="chevronRight" size={16} />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="pop-nav">
        <button className="pop-arrow" onClick={() => move(-1)} aria-label="Previous dish">
          <Icon name="chevronLeft" size={20} />
        </button>
        <button className="pop-arrow" onClick={() => move(1)} aria-label="Next dish">
          <Icon name="chevronRight" size={20} />
        </button>
      </div>
    </div>
  );
}
