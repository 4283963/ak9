const Koa = require('koa');
const cors = require('koa-cors');
const serve = require('koa-static');
const path = require('path');
const apiRoutes = require('./routes/api');

const app = new Koa();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  headers: ['Content-Type', 'Authorization']
}));

app.use(serve(path.join(__dirname, '../public')));

app.use(async (ctx, next) => {
  console.log(`${ctx.method} ${ctx.url}`);
  await next();
});

app.use(apiRoutes.routes());
app.use(apiRoutes.allowedMethods());

app.use(async (ctx) => {
  if (ctx.status === 404) {
    ctx.type = 'application/json';
    ctx.body = {
      code: 404,
      message: 'Not Found'
    };
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
  console.log(`📊 3D Viewer: http://localhost:${PORT}/3d/slot`);
  console.log(`🔌 API: http://localhost:${PORT}/api/v1/mesh/stress`);
});

module.exports = app;
