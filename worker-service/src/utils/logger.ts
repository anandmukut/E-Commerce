export class Logger {
  static info(message: string, meta?: any): void {
    console.log(`[${new Date().toISOString()}] [WORKER] [INFO]: ${message}`, meta ? JSON.stringify(meta) : '');
  }

  static warn(message: string, meta?: any): void {
    console.warn(`[${new Date().toISOString()}] [WORKER] [WARN]: ${message}`, meta ? JSON.stringify(meta) : '');
  }

  static error(message: string, meta?: any): void {
    console.error(`[${new Date().toISOString()}] [WORKER] [ERROR]: ${message}`, meta ? JSON.stringify(meta) : '');
  }
}
