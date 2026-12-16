import { handle } from '@astrojs/cloudflare/handler';

export default {
  fetch(request: Request, env: Parameters<typeof handle>[1], context: Parameters<typeof handle>[2]) {
    return handle(request, env, context);
  },
};