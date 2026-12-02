import { MathUtils } from "three";
import { SUMMER_MOON_X, SUMMER_MOON_Z } from "./summer-light.js";

// The island terrain is centered at (0, 0); the sign of this dot product selects the peninsula.
export function moonlightDistance(x, z) {
  return x * SUMMER_MOON_X + z * SUMMER_MOON_Z;
}

export function fireworkRegionFade(x, z) {
  return 1 - MathUtils.smoothstep(moonlightDistance(x, z), -9, 0);
}

export function clipFireworkHaze(material, billboard = false) {
  material.customProgramCacheKey = () => billboard ? "firework-zone-sprite" : "firework-zone-surface";
  material.onBeforeCompile = (shader) => {
    const normal = `vec3(${SUMMER_MOON_X}, 0., ${SUMMER_MOON_Z})`;
    const point = billboard
      ? `dot(mvPosition.xyz, mat3(viewMatrix) * ${normal}) + dot(cameraPosition, ${normal})`
      : `dot((modelMatrix * vec4(transformed, 1.)).xyz, ${normal})`;
    shader.vertexShader = "varying float moonSide;\n" + shader.vertexShader.replace("#include <project_vertex>",
      billboard ? "#include <project_vertex>" : `#include <project_vertex>\n moonSide = ${point};`);
    if (billboard) shader.vertexShader = shader.vertexShader.replace("gl_Position = projectionMatrix * mvPosition;",
      `moonSide = ${point};\n gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = "varying float moonSide;\n" + shader.fragmentShader.replace("#include <alphatest_fragment>",
      "diffuseColor.a *= 1. - smoothstep(-9., 0., moonSide);\n #include <alphatest_fragment>");
  };
}
