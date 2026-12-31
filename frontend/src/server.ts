import { AngularNodeAppEngine, createNodeRequestHandler, isMainModule, writeResponseToNodeResponse } from '@angular/ssr/node';
import express, { Request, Response } from 'express';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { join } from 'node:path';

const browserFiles = join(import.meta.dirname, '../browser');
const apiOrigin = process.env['API_ORIGIN'] || 'http://localhost:3000';

const app = express();
const angular = new AngularNodeAppEngine();

/** Passes a request on to the API, so the browser only ever talks to one origin. */
const forwardToApi = (req: Request, res: Response): void => {
  const target = new URL(req.originalUrl, apiOrigin);
  if (target.origin !== new URL(apiOrigin).origin) {
    res.sendStatus(400);
    return;
  }

  const forwardedFor = [req.headers['x-forwarded-for'], req.socket.remoteAddress].filter(Boolean).join(', ');
  const send = target.protocol === 'https:' ? httpsRequest : httpRequest;
  const upstream = send(
    target,
    { method: req.method, headers: { ...req.headers, host: target.host, 'x-forwarded-for': forwardedFor } },
    (reply) => {
      res.writeHead(reply.statusCode ?? 502, reply.headers);
      reply.pipe(res);
    }
  );
  upstream.on('error', () => {
    if (res.headersSent) res.destroy();
    else res.status(502).json({ success: false, message: 'The server is unavailable. Please try again shortly.' });
  });
  req.pipe(upstream);
};

app.use('/api', forwardToApi);
app.use('/uploads', forwardToApi);
app.use(express.static(browserFiles, { maxAge: '1y', index: false, redirect: false }));

app.use((req, res, next) => {
  angular
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

if (isMainModule(import.meta.url)) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, () => console.log(`EventManager running on http://localhost:${port}`));
}

export const reqHandler = createNodeRequestHandler(app);
