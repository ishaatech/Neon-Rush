
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";

function Wheel({ position }) {
  const wheel = useRef();

  useFrame((_, delta) => {
    if (wheel.current) {
      wheel.current.rotation.x += delta * 0.8;
    }
  });

  return (
    <group ref={wheel} position={position} rotation={[0, 0, Math.PI / 2]}>
      {/* Tire */}
      <mesh castShadow>
        <cylinderGeometry args={[0.43, 0.43, 0.28, 40]} />
        <meshStandardMaterial color="#101319" roughness={0.82} />
      </mesh>

      {/* Metallic rim */}
      <mesh position={[0, 0, 0.15]}>
        <cylinderGeometry args={[0.27, 0.27, 0.025, 12]} />
        <meshStandardMaterial
          color="#9ba8b7"
          metalness={0.9}
          roughness={0.25}
        />
      </mesh>

      {/* Center hub */}
      <mesh position={[0, 0, 0.18]}>
        <cylinderGeometry args={[0.09, 0.09, 0.04, 24]} />
        <meshStandardMaterial
          color="#00eaff"
          emissive="#00aabb"
          emissiveIntensity={1.2}
        />
      </mesh>
    </group>
  );
}

export default function Supercar() {
  const car = useRef();

  return (
    <group ref={car} position={[0, 0, 0]}>

      {/* Main chassis */}
      <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.48, 4.1]} />
        <meshStandardMaterial
          color="#071b36"
          metalness={0.9}
          roughness={0.22}
        />
      </mesh>

      {/* Lower front bumper */}
      <mesh position={[0, 0.52, 2.12]} castShadow>
        <boxGeometry args={[1.95, 0.2, 0.22]} />
        <meshStandardMaterial
          color="#07101e"
          metalness={0.85}
          roughness={0.25}
        />
      </mesh>

      {/* Front hood */}
      <mesh position={[0, 0.94, 1.15]} castShadow>
        <boxGeometry args={[1.78, 0.16, 1.65]} />
        <meshStandardMaterial
          color="#09274a"
          metalness={0.9}
          roughness={0.2}
        />
      </mesh>

      {/* Cabin */}
      <mesh
        position={[0, 1.38, -0.12]}
        rotation={[-0.08, 0, 0]}
        castShadow
      >
        <boxGeometry args={[1.45, 0.78, 1.95]} />
        <meshStandardMaterial
          color="#07101d"
          metalness={0.85}
          roughness={0.18}
        />
      </mesh>

      {/* Front windshield */}
      <mesh position={[0, 1.53, 0.77]} rotation={[-0.35, 0, 0]}>
        <boxGeometry args={[1.35, 0.55, 0.045]} />
        <meshPhysicalMaterial
          color="#102b42"
          metalness={0.6}
          roughness={0.08}
          transparent
          opacity={0.8}
        />
      </mesh>

      {/* Rear windshield */}
      <mesh position={[0, 1.53, -1.04]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[1.32, 0.48, 0.045]} />
        <meshPhysicalMaterial
          color="#102b42"
          metalness={0.6}
          roughness={0.08}
          transparent
          opacity={0.8}
        />
      </mesh>

      {/* Side windows */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.735, 1.42, -0.12]}
        >
          <boxGeometry args={[0.035, 0.47, 1.45]} />
          <meshPhysicalMaterial
            color="#12324a"
            metalness={0.5}
            roughness={0.1}
            transparent
            opacity={0.85}
          />
        </mesh>
      ))}

      {/* Front headlights */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.67, 0.91, 2.08]}
        >
          <boxGeometry args={[0.48, 0.065, 0.035]} />
          <meshStandardMaterial
            color="#c8ffff"
            emissive="#00dfff"
            emissiveIntensity={5}
          />
        </mesh>
      ))}

      {/* Rear neon lights */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.66, 0.85, -2.07]}
        >
          <boxGeometry args={[0.5, 0.07, 0.035]} />
          <meshStandardMaterial
            color="#ff174d"
            emissive="#ff003c"
            emissiveIntensity={4}
          />
        </mesh>
      ))}

      {/* Side neon strips */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.965, 0.48, 0]}
        >
          <boxGeometry args={[0.025, 0.045, 2.7]} />
          <meshStandardMaterial
            color="#00eaff"
            emissive="#00eaff"
            emissiveIntensity={3}
          />
        </mesh>
      ))}

      {/* Wheels */}
      {[
        [-1.02, 0.43, 1.25],
        [1.02, 0.43, 1.25],
        [-1.02, 0.43, -1.3],
        [1.02, 0.43, -1.3],
      ].map((position, index) => (
        <Wheel key={index} position={position} />
      ))}

      {/* Rear spoiler supports */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.58, 1.13, -1.65]}
        >
          <boxGeometry args={[0.08, 0.48, 0.08]} />
          <meshStandardMaterial color="#161c26" metalness={0.9} />
        </mesh>
      ))}

      {/* Rear spoiler */}
      <mesh position={[0, 1.39, -1.72]}>
        <boxGeometry args={[1.85, 0.09, 0.35]} />
        <meshStandardMaterial
          color="#101722"
          metalness={0.9}
          roughness={0.2}
        />
      </mesh>

    </group>
  );
}
