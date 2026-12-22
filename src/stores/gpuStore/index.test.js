import GpuStore from "./index";
import agent from "../../agent";

jest.mock("../../agent", () => ({ GpuInfo: { get: jest.fn() } }));

const sample = { gpus: [{ index: 1, "memory.total": 100, "memory.used": 20 }] };
const setup = () => {
  const store = new GpuStore();
  store.setup({ gpuInfo: { servers: [
    { url: "/local", aliases: ["deepdetect"] }, { url: "/remote" }
  ] } });
  return store;
};

test("a failed server drops stale stats and recommendations, then recovers", async () => {
  const server = setup().servers[0];
  agent.GpuInfo.get.mockResolvedValueOnce(sample).mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce(sample).mockResolvedValueOnce({ gpus: [] });
  await server.loadGpuInfo();
  expect(server.recommendedGpuIndex).toBe(1);
  await server.loadGpuInfo();
  expect(server.gpuInfo).toBeNull();
  expect(server.recommendedGpuIndex).toBe(-1);
  await server.loadGpuInfo();
  expect(server.error).toBe(false);
  expect(server.isAvailable).toBe(true);
  expect(server.aliases).toContain("deepdetect");
  await server.loadGpuInfo();
  expect(server.recommendedGpuIndex).toBe(-1);
});

test("a pending remote poll does not block or overlap local polls", async () => {
  jest.useFakeTimers();
  const store = setup();
  const get = agent.GpuInfo.get.mockClear();
  get.mockImplementation(url => url === "/local" ? sample : new Promise(() => {}));
  store.loadGpuInfo();
  await Promise.resolve();
  await Promise.resolve();
  jest.advanceTimersByTime(5000);
  expect(get.mock.calls).toEqual([["/local"], ["/remote"], ["/local"]]);
  store.stop();
  jest.useRealTimers();
});
