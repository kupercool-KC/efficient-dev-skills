import { HeroReel } from "@/components/HeroReel";

// Landing: one screen, no scrolling. The pain first, the promise second, one button.
export default function Landing() {
  return (
    <div className="landing">
      <header>
        <span className="brand">my<span>cut</span></span>
        <a href="/studio" className="btn small">כניסה לספרים</a>
      </header>
      <main className="hero">
        <div className="copy enter">
          <span className="eyebrow">לספרים ולמעצבי שיער שלא אוהבים הפתעות</span>
          <h1><s>״זה לא מה שביקשתי״</s><br />נגמר.</h1>
          <p className="lead">
            הלקוח רואה את התספורת על הראש שלו, מכל זווית, לפני שהמכונה נדלקת. הוא מאשר, ואתה מקבל הוראות עבודה קצרות ומספר מכונה לכל אזור. אין איפה להתבלבל.
          </p>
          <div className="cta">
            <a href="/studio" className="btn primary">לנסות על לקוח אחד</a>
            <span className="muted small">חינם. התמונות של הלקוחות נשארות פרטיות.</span>
          </div>
          <ol className="steps">
            <li><b>1</b>מצלמים 3 תמונות</li>
            <li><b>2</b>בוחרים תספורת, צבע או זקן</li>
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
