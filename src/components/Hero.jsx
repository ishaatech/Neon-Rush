
export default function Hero() {
  return (
    <section
      className="hero"
      id="about"
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "1672 / 941",
        overflow: "hidden",
        background: "#030711",
      }}
    >
      <img
        src="/images/hero-bg.png"
        alt="NEON RUSH — Own the Night"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          display: "block",
        }}
      />

      {/* Functional START ENGINE button over the artwork */}
      <a
        href="#play"
        aria-label="Start Engine"
        style={{
          position: "absolute",
          left: "2.9%",
          top: "65.3%",
          width: "15.4%",
          height: "7%",
        }}
      />

      {/* Functional EXPLORE GARAGE button */}
      <a
        href="#garage"
        aria-label="Explore Garage"
        style={{
          position: "absolute",
          left: "18.7%",
          top: "65.3%",
          width: "16%",
          height: "7%",
        }}
      />
    </section>
  );
}
