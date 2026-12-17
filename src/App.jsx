
import { useEffect, useState } from "react";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Garage from "./components/Garage";
import DrivingGame from "./components/DrivingGame";
import Footer from "./components/footer";

export default function App() {
  const [coins, setCoins] = useState(() =>
    Number(localStorage.getItem("neonRushCoins") || 0)
  );

  const [ownedCars, setOwnedCars] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("neonRushOwnedCars") || '["elitra"]'
      );
    } catch {
      return ["elitra"];
    }
  });

  const [equippedCar, setEquippedCar] = useState(
    () => localStorage.getItem("neonRushEquippedCar") || "elitra"
  );

  useEffect(() => {
    localStorage.setItem("neonRushCoins", String(coins));
  }, [coins]);

  useEffect(() => {
    localStorage.setItem("neonRushOwnedCars", JSON.stringify(ownedCars));
  }, [ownedCars]);

  useEffect(() => {
    localStorage.setItem("neonRushEquippedCar", equippedCar);
  }, [equippedCar]);

  function purchaseCar(id, price) {
    if (ownedCars.includes(id) || coins < price) return false;

    setCoins((current) => current - price);
    setOwnedCars((current) => [...current, id]);
    return true;
  }

  function spendCoins(amount) {
    if (coins < amount) return false;

    setCoins((current) => current - amount);
    return true;
  }

  return (
    <>
      <Navbar />

      <main>
        <Hero />

        <Garage
          coins={coins}
          ownedCars={ownedCars}
          equippedCar={equippedCar}
          onPurchaseCar={purchaseCar}
          onSpendCoins={spendCoins}
          onEquipCar={setEquippedCar}
        />

        <DrivingGame
          coins={coins}
          onCoinsEarned={(amount) =>
            setCoins((current) => current + amount)
          }
          equippedCar={equippedCar}
        />
      </main>

      <Footer />
    </>
  );
}
