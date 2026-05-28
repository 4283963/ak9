const Router = require('koa-router');
const MeshController = require('../controllers/MeshController');

const router = new Router({ prefix: '/api/v1' });

router.get('/mesh/structures', MeshController.getStructures);
router.get('/mesh/stress', MeshController.getStressData);

module.exports = router;
