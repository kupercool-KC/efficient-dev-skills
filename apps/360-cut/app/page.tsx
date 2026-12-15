import { HeroReel } from "@/components/HeroReel";

// Landing: one screen, no scrolling. The pain first, the promise second, one button.
export default function Landing() {
  return (
    <div className="landing">
      <header>
        <span className="brand">360<span>cut</span></span>
        <a href="/studio" className="btn small">כניסה לספרים</a>
      </header>
      <main className="hero">
        <div className="copy enter">
          <span className="eyebrow">לספרים שלא אוהבים הפתעות</span>
          <h1><s>״זה לא מה שביקשתי״</s><br />נגמר.</h1>
          <p className="lead">
            הלקוח רואה את התספורת על הראש שלו, מכל זווית, לפני שהמכונה נדלקת. הוא מאשר, ואתה מקבל מספר מכונה לכל אזור. אין איפה להתבלבל.
          </p>
          <div className="cta">
            <a href="/studio" className="btn primary">לנסות על לקוח אחד</a>
            <span className="muted small">חינם. התמונות נשארות במכשיר שלך.</span>
          </div>
          <ol className="steps">
            <li><b>1</b>מצלמים 3 תמונות</li>
            <li><b>2</b>בוחרים תספורת וזקן</li>
            <li><b>3</b>מאשרים יחד וחותכים</li>
          </ol>
        </div>
        <div className="visual">
          <HeroReel />
        </div>
      </main>
    </div>
  );
}
