
import { Canvas } from "@react-three/fiber";
import { Environment, OrbitControls, ContactShadows } from "@react-three/drei";
import HypercarModel from "./HypercarModel";

export default function CarShowcase() {
  return (
    <section className="garage" id="garage">
      <div className="section-heading">
        <p>NEON RUSH / EXCLUSIVE VEHICLES</p>
        <h2>BUILT TO DOMINATE.</h2>
      </div>
      <div className="showcase">
        <Canvas camera={{ position: [6, 3, 7], fov: 42 }}>
          <ambientLight intensity={1.5} />
          <directionalLight position={[5, 8, 5]} intensity={3} />
          <pointLight position={[-4, 2, 0]} color="#0077ff" intensity={15} />
          <pointLight position={[4, 2, -2]} color="#00cfff" intensity={12} />
          <Environment preset="night" />
          <HypercarModel />
          <ContactShadows position={[0, -0.5, 0]} opacity={0.5} scale={12} />
          <OrbitControls enablePan={false} minDistance={4} maxDistance={12} />
        </Canvas>
      </div>
      <p className="garage-caption">NR — X01 / MIDNIGHT HYPERCAR</p>
    </section>
  );
}
