
import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { Box3, Vector3 } from "three";

const MODEL_PATHS = {
  elitra: "/models/elitra.glb",
  vortex: "/models/vortex.glb",
  spectre: "/models/spectre.glb",
  phantom: "/models/phantom.glb",
  titan: "/models/titan.glb",
};

export default function HypercarModel({ carId = "elitra" }) {
  const modelPath = MODEL_PATHS[carId] || MODEL_PATHS.elitra;
  const { scene } = useGLTF(modelPath);

  const car = useMemo(() => {
    const model = scene.clone(true);

    model.traverse((object) => {
      if (!object.isMesh || !object.material) return;

      object.castShadow = true;
      object.receiveShadow = true;

      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];

      const updatedMaterials = materials.map((original) => {
        const mat = original.clone();
        const name = `${mat.name} ${object.name}`.toLowerCase();

        // Preserve original model colours and textures.
        if (/glass|window|windshield/.test(name)) {
          mat.roughness = 0.15;
          mat.metalness = 0.2;
        }

        if (/tire|tyre|rubber/.test(name)) {
          mat.roughness = 0.85;
        }

        return mat;
      });

      object.material = Array.isArray(object.material)
        ? updatedMaterials
        : updatedMaterials[0];
    });

    model.updateMatrixWorld(true);

    const bounds = new Box3().setFromObject(model);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());

    const scale = 5 / Math.max(size.x, size.z);

    return {
      model,
      scale,
      position: [
        -center.x * scale,
        -bounds.min.y * scale,
        -center.z * scale,
      ],
    };
  }, [scene]);

  return (
    <group position={car.position} scale={car.scale}>
      <group rotation={[0, Math.PI, 0]}>
        <primitive object={car.model} />
      </group>
    </group>
  );
}

// Preload all available cars.
Object.values(MODEL_PATHS).forEach((path) => {
  useGLTF.preload(path);
});
