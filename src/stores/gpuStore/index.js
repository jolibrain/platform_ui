import { makeAutoObservable } from "mobx";

import GpuStatServer from "./server";

export default class GpuStore {
  refreshRate = 5000;
  servers = [];

  stopPolling = null;

  constructor() {
    makeAutoObservable(this);
  }

  setup(configStore) {
    this.stop();
    this.servers = [];
    const { gpuInfo } = configStore;
    this.refreshRate = Number(gpuInfo.refreshRate) > 0 ? Number(gpuInfo.refreshRate) : 5000;

    if (gpuInfo.servers && gpuInfo.servers.length > 0) {
      gpuInfo.servers.forEach(serverConfig => {
        this.servers.push(new GpuStatServer(serverConfig));
      });
    }
  }

  stop() {
    if (this.stopPolling) this.stopPolling();
    this.stopPolling = null;
  }

  loadGpuInfo() {
    this.stop();
    let stopped = false;
    const timers = new Map();
    this.stopPolling = () => {
      stopped = true;
      timers.forEach(timer => clearTimeout(timer));
    };

    const poll = async server => {
      await server.loadGpuInfo();
      if (!stopped) {
        timers.set(server, setTimeout(() => poll(server), this.refreshRate));
      }
    };
    this.servers.forEach(poll);
  }
}
