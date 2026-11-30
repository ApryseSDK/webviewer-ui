export default function createInstanceCore(base, Core, overrides) {
  const instanceCore = Object.defineProperties({ ...base }, Object.getOwnPropertyDescriptors(Core));
  return Object.assign(instanceCore, overrides);
}
