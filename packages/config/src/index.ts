export type ServiceEnvironment = {
  readonly port: number;
  readonly env: 'development' | 'test' | 'production';
};

// Minimal env loader; services pass a default port to avoid clashes in local dev.
export const loadDefaultEnv = (fallbackPort = 3000): ServiceEnvironment => {
  const port = Number(process.env.PORT ?? fallbackPort);
  const env = (process.env.NODE_ENV as ServiceEnvironment['env']) ?? 'development';
  return { port, env };
};
