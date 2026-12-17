
import { Suspense, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import GarageCarModel from "./GarageCarModel";
import "../garage.css";

const CARS = [
  {
    id: "elitra",
    name: "ELITRA",
    sub: "XR-9000",
    tier: "S CLASS",
    price: 0,
    accent: "#ff3d9a",
    accent2: "#00eaff",
    stats: { engine: 78, suspension: 64, tires: 70, aero: 82, strength: 60 },
  },
  {
    id: "vortex",
    name: "VORTEX",
    sub: "SC-700",
    tier: "A CLASS",
    price: 650,
    accent: "#00eaff",
    accent2: "#8b65ff",
    stats: { engine: 70, suspension: 72, tires: 66, aero: 68, strength: 74 },
  },
  {
    id: "spectre",
    name: "SPECTRE",
    sub: "E-HYPER",
    tier: "S CLASS",
    price: 1100,
    accent: "#ffbd4a",
    accent2: "#ff3d9a",
    stats: { engine: 84, suspension: 58, tires: 62, aero: 76, strength: 55 },
  },
  {
    id: "phantom",
    name: "PHANTOM",
    sub: "CLASSIC LX",
    tier: "LUXURY CLASS",
    price: 1800,
    accent: "#b78cff",
    accent2: "#00eaff",
    stats: { engine: 68, suspension: 90, tires: 82, aero: 65, strength: 95 },
  },
  {
    id: "titan",
    name: "TITAN",
    sub: "STRETCH X",
    tier: "LUXURY CLASS",
    price: 2500,
    accent: "#ffbd4a",
    accent2: "#ffffff",
    stats: { engine: 60, suspension: 95, tires: 85, aero: 55, strength: 100 },
  },
];

const STAT_ROWS = [
  ["engine", "ENGINE"],
  ["suspension", "SUSPENSION"],
  ["tires", "TIRES"],
  ["aero", "AERODYNAMICS"],
  ["strength", "STRENGTH"],
];

const MAX_LEVEL = 5;

const emptyLevels = () => ({
  engine: 0,
  suspension: 0,
  tires: 0,
  aero: 0,
  strength: 0,
});

function Stage({ car }) {
  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[-6, 7, 5]} intensity={2.5} color={car.accent2} />
      <directionalLight position={[6, 5, -4]} intensity={2.5} color={car.accent} />
      <directionalLight position={[0, 8, 6]} intensity={1.5} />

      <Environment preset="night" />

      <mesh position={[0, -0.1, 0]}>
        <cylinderGeometry args={[4.4, 4.6, 0.2, 64]} />
        <meshStandardMaterial color="#140b2e" metalness={0.9} roughness={0.25} />
      </mesh>

      {[
        [3.95, car.accent],
        [3.2, car.accent2],
      ].map(([radius, color]) => (
        <mesh
          key={radius}
          position={[0, 0.01, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[radius - 0.07, radius, 96]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      ))}

      <GarageCarModel car={car.id} />
    </>
  );
}

export default function Garage({
  coins = 0,
  ownedCars = ["elitra"],
  equippedCar = "elitra",
  onPurchaseCar,
  onSpendCoins,
  onEquipCar,
}) {
  const [index, setIndex] = useState(0);
  const [message, setMessage] = useState("");

  const [levels, setLevels] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("neonRushUpgrades") || "{}");
    } catch {
      return {};
    }
  });

  const car = CARS[index];
  const owned = ownedCars.includes(car.id);
  const equipped = equippedCar === car.id;
  const lv = levels[car.id] || emptyLevels();

  const value = (key) => Math.min(100, car.stats[key] + lv[key] * 5);
  const cost = (key) => 250 + lv[key] * 200;

  const rating = Math.round(
    STAT_ROWS.reduce((sum, [key]) => sum + value(key), 0) / STAT_ROWS.length
  );

  function go(direction) {
    setIndex((current) => (current + direction + CARS.length) % CARS.length);
    setMessage("");
  }

  function purchase() {
    if (owned) return;

    if (coins < car.price) {
      setMessage("NOT ENOUGH COINS. COMPLETE MORE RACES!");
      return;
    }

    const success = onPurchaseCar?.(car.id, car.price);

    if (success) {
      setMessage(`${car.name} PURCHASED!`);
    } else {
      setMessage("PURCHASE FAILED. CHECK YOUR COIN SYSTEM.");
    }
  }

  function upgrade(key) {
    if (!owned) {
      setMessage("BUY THIS CAR BEFORE UPGRADING IT.");
      return;
    }

    if (lv[key] >= MAX_LEVEL) return;

    const price = cost(key);

    if (coins < price) {
      setMessage("NOT ENOUGH COINS FOR THIS UPGRADE.");
      return;
    }

    const success = onSpendCoins?.(price);

    if (!success) {
      setMessage("NOT ENOUGH COINS.");
      return;
    }

    const updated = {
      ...levels,
      [car.id]: {
        ...lv,
        [key]: lv[key] + 1,
      },
    };

    setLevels(updated);
    localStorage.setItem("neonRushUpgrades", JSON.stringify(updated));
    setMessage(`${key.toUpperCase()} UPGRADED!`);
  }

  function equip() {
    if (!owned) {
      setMessage("PURCHASE THIS CAR FIRST.");
      return;
    }

    onEquipCar?.(car.id);
    setMessage(`${car.name} EQUIPPED!`);
  }

  return (
    <section className="gx" id="garage">
      <div className="gx-head">
        <p>NEON RUSH / GARAGE</p>
        <h2>TUNE YOUR MACHINE.</h2>
      </div>

      <div
        className="gx-room"
        style={{
          "--accent": car.accent,
          "--accent2": car.accent2,
        }}
      >
        <div className="gx-rings" />

        <div className="gx-canvas">
          <Canvas
            dpr={[1, 1.5]}
            camera={{ position: [6, 2.6, 7.5], fov: 38 }}
            gl={{ alpha: true, antialias: true }}
            shadows
          >
            <Suspense fallback={null}>
              <Stage car={car} />
            </Suspense>
          </Canvas>
        </div>

        <div className="gx-top">
          <span className="gx-tag">GARAGE</span>
          <span className="gx-credits">
            <span>◈</span> {coins.toLocaleString()} COINS
          </span>
        </div>

        <div className="gx-name">
          <small>{car.tier}</small>
          <h3>{car.name}</h3>
          <span>{car.sub}</span>

          <div className="gx-rating">
            <strong>{rating}</strong>
            <em>RATING</em>
          </div>

          {!owned && (
            <p className="gx-msg">
              PRICE: {car.price.toLocaleString()} COINS
            </p>
          )}

          {owned && (
            <p className="gx-msg">
              {equipped ? "CURRENTLY EQUIPPED" : "OWNED VEHICLE"}
            </p>
          )}
        </div>

        <button className="gx-arrow left" onClick={() => go(-1)} aria-label="Previous car">
          ‹
        </button>

        <button className="gx-arrow right" onClick={() => go(1)} aria-label="Next car">
          ›
        </button>

        <div className="gx-panel">
          <h4>UPGRADES</h4>

          {STAT_ROWS.map(([key, label]) => (
            <div className="gx-stat" key={key}>
              <span className="gx-label">{label}</span>

              <div className="gx-bar">
                <i style={{ width: `${value(key)}%` }} />
              </div>

              <span className="gx-val">{value(key)}</span>

              <button
                className="gx-plus"
                onClick={() => upgrade(key)}
                disabled={!owned || lv[key] >= MAX_LEVEL}
                title={!owned ? "Purchase this car first" : lv[key] >= MAX_LEVEL ? "Max level" : `Upgrade for ${cost(key)} coins`}
              >
                {!owned ? "LOCKED" : lv[key] >= MAX_LEVEL ? "MAX" : `+ ${cost(key)}`}
              </button>
            </div>
          ))}

          <p className="gx-msg" role="status">{message}</p>

          <div
            className="gx-actions"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              width: "100%",
              position: "relative",
              zIndex: 10,
              marginTop: "18px",
            }}
          >
            {!owned ? (
              <button
                className="gx-btn"
                onClick={purchase}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "100%",
                  minHeight: "48px",
                  visibility: "visible",
                  opacity: 1,
                  background: "linear-gradient(100deg, #ff3d9a, #8b65ff)",
                  color: "#ffffff",
                  border: "1px solid #ff8ac5",
                  fontWeight: 900,
                  fontSize: "14px",
                  cursor: "pointer",
                  position: "relative",
                  zIndex: 11,
                }}
              >
                BUY CAR — {car.price.toLocaleString()} COINS
              </button>
            ) : (
              <button
                className="gx-btn"
                onClick={equip}
                disabled={equipped}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "100%",
                  minHeight: "48px",
                  visibility: "visible",
                  opacity: 1,
                }}
              >
                {equipped ? "EQUIPPED" : "EQUIP CAR"}
              </button>
            )}

            <a className="gx-btn ghost" href="#play">
              TEST DRIVE
            </a>
          </div>
        </div>

        <div className="gx-dots">
          {CARS.map((item, i) => (
            <button
              key={item.id}
              className={i === index ? "on" : ""}
              onClick={() => {
                setIndex(i);
                setMessage("");
              }}
              aria-label={`Show ${item.name}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
