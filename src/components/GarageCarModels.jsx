
import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

const MODEL_PATHS = {
  elitra: "/models/elitra.glb",
  vortex: "/models/vortex.glb",
  spectre: "/models/spectre.glb",
  phantom: "/models/phantom.glb",
  titan: "/models/titan.glb",
};

export default function GarageCarModel({ car }) {
  const path = MODEL_PATHS[car] || MODEL_PATHS.elitra;
  const { scene } = useGLTF(path);

  const fitted = useMemo(() => {
    const model = scene.clone(true);

    model.traverse((object) => {
      if (!object.isMesh) return;

      object.castShadow = true;
      object.receiveShadow = true;

      if (Array.isArray(object.material)) {
        object.material = object.material.map((material) =>
          material.clone()
        );
      } else if (object.material) {
        object.material = object.material.clone();
      }
    });

    model.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());

    const horizontalSize = Math.max(size.x, size.z);
    const scale = 4.8 / horizontalSize;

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
    <group
      position={fitted.position}
      scale={fitted.scale}
    >
      <primitive object={fitted.model} />
    </group>
  );
}

Object.values(MODEL_PATHS).forEach((path) => {
  useGLTF.preload(path);
});
