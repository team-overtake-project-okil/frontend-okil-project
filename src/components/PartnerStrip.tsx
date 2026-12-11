import department from "../assets/artificial-intelligence.webp";
import clarityScribe from "../assets/clarityscribe.webp";
import university from "../assets/lviv-polytechnic.webp";
import "./PartnerStrip.css";

export function PartnerStrip() {
  return (
    <section className="partner-strip" aria-labelledby="partner-strip-title">
      <h2 id="partner-strip-title">Партнери</h2>
      <ul className="partner-strip-list">
        <li>
          <a
            className="partner-strip-link"
            href="https://github.com/OlekBliter/clarity-scribe"
          >
            <img
              src={clarityScribe}
              loading="lazy"
              decoding="async"
              width="188"
              height="65"
              alt="ClarityScribe"
            />
          </a>
        </li>
        <li>
          <a className="partner-strip-link" href="https://aidept.com.ua/uk">
            <img
              className="partner-strip-department"
              src={department}
              loading="lazy"
              decoding="async"
              width="214"
              height="66"
              alt="Artificial Intelligence, кафедра СШІ"
            />
          </a>
        </li>
        <li>
          <a className="partner-strip-link" href="https://lpnu.ua/">
            <img
              src={university}
              loading="lazy"
              decoding="async"
              width="265"
              height="74"
              alt="Національний університет «Львівська політехніка»"
            />
          </a>
        </li>
      </ul>
    </section>
  );
}
