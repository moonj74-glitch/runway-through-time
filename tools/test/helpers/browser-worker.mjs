import { Worker as NodeWorker } from 'node:worker_threads';
// Executes the actual production module worker, without replacing validation logic.
export class BrowserWorker {
  constructor(url) {
    this.worker = new NodeWorker(`const { parentPort, workerData } = require('node:worker_threads');
      globalThis.self = { postMessage: value => parentPort.postMessage(value) };
      import(workerData.url).then(() => parentPort.on('message', data => self.onmessage({data})));`,
      {eval:true,execArgv:[],workerData:{url:url.href}});
    this.worker.on('message',data=>this.onmessage?.({data}));
    this.worker.on('error',error=>this.onerror?.(error));
  }
  postMessage(value) { this.worker.postMessage(value); }
  terminate() { return this.worker.terminate(); }
}
globalThis.Worker=BrowserWorker;
