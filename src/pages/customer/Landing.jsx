import Icon from "../../components/icons/Icon.jsx";
import SafeImg from "../../components/common/SafeImg.jsx";
import CanteenGrid from "../../components/customer/CanteenGrid.jsx";
import PopularCarousel from "../../components/customer/PopularCarousel.jsx";
import Footer from "../../components/layout/Footer.jsx";
import { IMG } from "../../data/images.js";
import { MENU_SEED } from "../../data/menu.js";

// Seven dishes: five on screen, one parked off each edge so wrap-around stays hidden.
const POPULAR_IDS = ["M001", "M007", "M003", "M008", "M002", "M009", "M006"];

// data-reveal marks what animates in on scroll (see hooks/useReveal.js).
// Things that enter the screen together appear one by one in page order.

export default function Landing({ go }) {
  return (
    <div>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <span className="eyebrow-chip" data-reveal><img className="chip-logo" src="/gcit-emblem-light.png" alt="" />Gyalpozhing College of IT · Dragon Block</span>
            <h1>
              <span className="reveal-line" data-reveal="blur">Skip the Queue.</span><br />
              <span className="reveal-line" data-reveal="blur">Enjoy Your <span className="accent">Bite.</span></span>
            </h1>
            <p className="lead" data-reveal>Scan. Order. Enjoy. QuickBite lets you order from Upper and Lower Canteen straight from your phone, and we bring it to your table the moment it's ready.</p>
            <div className="hero-actions" data-reveal>
              <button className="btn btn-primary" onClick={() => go("canteens")}>Start Ordering <Icon name="chevronRight" size={17} /></button>
              <button className="btn btn-outline" onClick={() => go("canteens")}>View Menu</button>
            </div>
          </div>
          <div className="hero-media">
            <div data-reveal="zoom" data-reveal-delay="150">
              <SafeImg src={IMG.hero} alt="Fresh food spread ready to order" />
            </div>
            {/* The order-status badges pop in one after another, like the order's own journey. */}
            <div className="float-card float-1" data-reveal="pop" data-reveal-delay="700">
              <span className="float-icon" style={{ background: "#FFF3E8", color: "var(--primary)" }}><Icon name="receipt" size={17} /></span>
              Order #QB-1042
            </div>
            <div className="float-card float-2" data-reveal="pop" data-reveal-delay="950">
              <span className="float-icon" style={{ background: "#EAF1FF", color: "#3B82F6" }}><Icon name="clock" size={17} /></span>
              Preparing your order
            </div>
            <div className="float-card float-3" data-reveal="pop" data-reveal-delay="1200">
              <span className="float-icon" style={{ background: "var(--success-bg)", color: "var(--success)" }}><Icon name="checkCircle" size={17} /></span>
              On its way to your table
            </div>
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="wrap">
          <div className="section-head">
            <h2 data-reveal="blur">Choose your canteen</h2>
            <p data-reveal>Both canteens are in Dragon Block, right on campus.</p>
          </div>
          <CanteenGrid go={go} />
        </div>
      </section>

      <section className="section" style={{ background: "#FBF8F1" }}>
        <div className="wrap">
          <div className="section-head">
            <h2 data-reveal="blur">How QuickBite works</h2>
            <p data-reveal>Four simple steps from hungry to fed.</p>
          </div>
          <div className="steps-grid">
            {[
              { n: "01", t: "Scan", d: "Scan the QR code posted at your canteen.", icon: "grid" },
              { n: "02", t: "Order", d: "Choose your favourite food and add it to your cart.", icon: "cart" },
              { n: "03", t: "Track", d: "Follow your order status in real time.", icon: "clock" },
              { n: "04", t: "Enjoy", d: "We bring your food to your table the moment it's ready.", icon: "bowl" },
            ].map((s) => (
              <div className="step-card" key={s.n} data-reveal>
                <div className="step-num">{s.n}</div>
                <div className="step-icon"><Icon name={s.icon} size={22} stroke="var(--primary-deep)" /></div>
                <h4>{s.t}</h4>
                <p>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="wrap">
          <div className="section-head pop-head">
            <h2 data-reveal="blur">Popular today</h2>
            <p data-reveal>What most students are ordering right now.</p>
          </div>
        </div>
        <div data-reveal="zoom">
          <PopularCarousel
            items={POPULAR_IDS.map((id) => MENU_SEED.find((m) => m.id === id)).filter(Boolean)}
            onOrder={() => go("canteens")}
          />
        </div>
        <div className="pop-more" data-reveal="fade">
          <button className="btn btn-outline btn-sm" onClick={() => go("canteens")}>View Full Menu</button>
        </div>
      </section>

      <section className="section" id="why">
        <div className="wrap">
          <div className="section-head">
            <h2 data-reveal="blur">Why QuickBite</h2>
            <p data-reveal>Built for how students actually eat between classes.</p>
          </div>
          <div className="feat-grid">
            <div className="feat-card" data-reveal>
              <div className="fi"><Icon name="clock" size={20} /></div>
              <h4>Skip the queue</h4>
              <p>Order digitally without waiting in the physical ordering line.</p>
            </div>
            <div className="feat-card" data-reveal>
              <div className="fi"><Icon name="cart" size={20} /></div>
              <h4>Simple ordering</h4>
              <p>Browse the menu and order in just a few steps.</p>
            </div>
            <div className="feat-card" data-reveal>
              <div className="fi"><Icon name="map" size={20} /></div>
              <h4>Easy tracking</h4>
              <p>Know when your order is being prepared and completed.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="campus-band">
        <div className="wrap campus-inner">
          <span className="campus-kicker" data-reveal="fade">Made on campus, for campus</span>
          <img className="campus-logo" src="/gcit-logo-light.png" alt="Gyalpozhing College of Information Technology" data-reveal="zoom" />
          <p data-reveal>QuickBite serves the Upper and Lower Canteens in Dragon Block, built by GCIT students for everyone who eats there.</p>
        </div>
      </section>

      <section className="section-tight">
        <div className="wrap">
          <div className="hungry-card" data-reveal="zoom">
            <div className="hungry-art" data-reveal="pop" data-reveal-delay="250">
              {/* The picture already says "Hungry Already"; the copy beside it answers her. */}
              <img src="/hungry-panda.webp" alt="A hungry girl in a panda hoodie dreaming of pizza, a burger and bubble tea, saying Hungry Already" />
            </div>
            <div className="hungry-copy">
              <span className="hungry-kicker" data-reveal="fade">Tummy rumbling?</span>
              <h2 data-reveal="blur">Let's fix that in a few taps.</h2>
              <p data-reveal>Pick a canteen, choose your favourites and we'll bring them to your table. No queue, no waiting at the counter.</p>
            </div>
          </div>
        </div>
      </section>

      <Footer go={go} />
    </div>
  );
}
