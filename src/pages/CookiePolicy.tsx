import { LegalPage, LegalSection } from "@/components/LegalPage";
import { STATIC_HEADS } from "@/seo/heads";

const ChangeCookieChoice = () => (
  <button
    type="button"
    className="text-primary hover:underline"
    onClick={() => {
      try {
        localStorage.removeItem("cookie-consent-v1");
      } catch {
        // ignore
      }
      window.clarity?.("consentv2", { analytics_Storage: "denied", ad_Storage: "denied" });
      window.location.reload();
    }}
  >
    Change your cookie choice
  </button>
);

const CookiePolicy = () => (
  <LegalPage
    head={STATIC_HEADS.cookies}
    heading="Cookie Policy"
    lastUpdated="December 2026"
  >
    <p>This site uses cookies to:</p>
    <ul className="list-disc pl-6 space-y-1">
      <li>Analyze site traffic and visitor interactions (Google Analytics and Microsoft Clarity)</li>
      <li>Measure our Facebook and Instagram ads (Meta Pixel)</li>
      <li>Remember your preferences</li>
      <li>Improve site performance</li>
    </ul>

    <LegalSection title="Types of Cookies We Use">
      <p>
        <strong className="text-foreground">Analytics Cookies:</strong> Google Analytics
        (G-X86CZEY9GV) tracks page views and user behavior anonymously.
        Microsoft Clarity records interactions such as clicks and scrolling on public pages to help
        us improve the site. It only loads if you choose Accept All.
      </p>
      <p>
        <strong className="text-foreground">Marketing Cookies:</strong> Meta Pixel measures visits and
        enquiries from our Facebook and Instagram ads. It only loads if you choose Accept All.
      </p>
      <p>
        <strong className="text-foreground">Functional Cookies:</strong> Remember your dark / light
        mode preference.
      </p>
    </LegalSection>

    <LegalSection title="How To Control Cookies">
      <p>
        You can disable cookies in your browser settings. Note that disabling cookies may affect
        site functionality.
      </p>
      <p>
        <ChangeCookieChoice /> at any time.
      </p>
    </LegalSection>

    <LegalSection title="Contact">
      <p>
        For questions contact{" "}
        <a href="mailto:joemaish084@gmail.com" className="text-primary hover:underline">
          joemaish084@gmail.com
        </a>
        .
      </p>
    </LegalSection>
  </LegalPage>
);

export default CookiePolicy;
