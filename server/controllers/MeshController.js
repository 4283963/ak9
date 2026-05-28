const MeshModel = require('../models/MeshModel');

class MeshController {
  static async getStructures(ctx) {
    try {
      const structures = await MeshModel.getAllStructures();
      ctx.body = {
        code: 0,
        message: 'success',
        data: structures
      };
    } catch (error) {
      console.error('Error fetching structures:', error);
      ctx.status = 500;
      ctx.body = {
        code: 500,
        message: 'Internal server error',
        error: error.message
      };
    }
  }

  static sanitizeParameters(params) {
    const { structure_id, angle_x = 0, angle_y = 0, force = 100, pull_force = 0, model_version = null } = params;
    
    return {
      structure_id: parseInt(structure_id) || 1,
      angle_x: Math.max(-90, Math.min(90, parseFloat(angle_x) || 0)),
      angle_y: Math.max(-90, Math.min(90, parseFloat(angle_y) || 0)),
      force: Math.max(10, Math.min(500, parseFloat(force) || 100)),
      pull_force: Math.max(0, Math.min(100, parseFloat(pull_force) || 0)),
      model_version: model_version ? String(model_version).trim() : null
    };
  }

  static calculateDeformation(pullForce, structureType = 'default') {
    const pullFactor = pullForce / 100;
    
    const baseStretch = pullFactor * 0.5;
    const twistAngle = pullFactor * Math.PI * 0.4;
    const shearFactor = pullFactor * 0.25;
    const wobbleAmplitude = pullFactor * 0.15;
    
    const weakPoints = {
      swallowtail: { x: 0.8, y: 0.2, z: 0.0 },
      through: { x: 0.6, y: 0.0, z: 0.0 },
      dovetail: { x: 0.0, y: 0.4, z: 0.0 },
      default: { x: 0.5, y: 0.0, z: 0.0 }
    };
    
    const weakPoint = weakPoints[structureType] || weakPoints.default;
    
    const breakProbability = pullFactor > 0.7 ? (pullFactor - 0.7) * 3.33 : 0;
    const isBreaking = breakProbability > 0.5;
    
    const stressAmplification = 1 + pullFactor * 2;
    
    return {
      stretch: baseStretch,
      twist: twistAngle,
      shear: shearFactor,
      wobble: wobbleAmplitude,
      weak_point: weakPoint,
      break_probability: breakProbability,
      is_breaking: isBreaking,
      pull_factor: pullFactor,
      stress_amplification: stressAmplification
    };
  }

  static clipStressData(stressData, maxPoints = 2000) {
    if (!stressData || stressData.length <= maxPoints) {
      return stressData;
    }

    const step = Math.ceil(stressData.length / maxPoints);
    const clipped = [];
    
    for (let i = 0; i < stressData.length; i += step) {
      clipped.push(stressData[i]);
    }

    return clipped;
  }

  static checkVersionCompatibility(clientVersion, serverVersion) {
    if (!clientVersion || !serverVersion) {
      return { compatible: true, mismatch: false };
    }

    const clientParts = clientVersion.split('.').map(Number);
    const serverParts = serverVersion.split('.').map(Number);

    const majorMatch = clientParts[0] === serverParts[0];
    const minorMatch = clientParts[1] <= serverParts[1];

    return {
      compatible: majorMatch && minorMatch,
      mismatch: !majorMatch
    };
  }

  static async getStressData(ctx) {
    try {
      const params = MeshController.sanitizeParameters(ctx.query);
      
      const { structure_id, angle_x, angle_y, force, pull_force, model_version } = params;
      
      const structureTypes = {
        1: 'swallowtail',
        2: 'through',
        3: 'dovetail'
      };
      const structureType = structureTypes[structure_id] || 'default';
      
      const deformation = MeshController.calculateDeformation(pull_force, structureType);

      let structure;
      try {
        structure = await MeshModel.getStructureById(structure_id);
      } catch (dbError) {
        console.warn('Database error, using fallback structure:', dbError.message);
        structure = {
          id: structure_id,
          name: '榫卯结构',
          model_path: null,
          model_version: '1.0.0',
          vertex_count: 100
        };
      }

      if (!structure) {
        structure = {
          id: 1,
          name: '默认结构',
          model_path: null,
          model_version: '1.0.0',
          vertex_count: 100
        };
      }

      const versionCheck = MeshController.checkVersionCompatibility(model_version, structure.model_version);

      let stressData = [];
      let dataSource = 'requested';

      try {
        stressData = await MeshModel.getStressData(structure_id, angle_x, angle_y, force);
        dataSource = 'requested';
      } catch (error) {
        console.warn('Failed to get requested stress data:', error.message);
      }

      if (stressData.length === 0) {
        try {
          stressData = await MeshModel.getClosestStressData(structure_id, angle_x, angle_y, force);
          dataSource = 'closest_match';
        } catch (error) {
          console.warn('Failed to get closest stress data:', error.message);
        }
      }

      if (versionCheck.mismatch || stressData.length === 0) {
        try {
          const baselineData = await MeshModel.getBaselineStressData(structure_id);
          if (baselineData.length > 0) {
            stressData = baselineData;
            dataSource = 'baseline';
            console.log(`Version mismatch detected, using baseline data for structure ${structure_id}`);
          }
        } catch (error) {
          console.warn('Failed to get baseline stress data:', error.message);
        }
      }

      if (stressData.length === 0) {
        try {
          stressData = await MeshModel.getFallbackStressData(structure_id);
          dataSource = 'fallback';
          console.log(`Using fallback stress data for structure ${structure_id}`);
        } catch (error) {
          console.warn('Failed to get fallback stress data:', error.message);
          stressData = MeshModel.generateDefaultStressData(100);
          dataSource = 'generated';
        }
      }

      stressData = MeshController.clipStressData(stressData, 2000);

      const pullFactor = deformation.pull_factor;
      const stressAmp = deformation.stress_amplification || 1;
      
      const vertices = stressData.map((item, idx) => {
        const baseStress = parseFloat(item.stress_value) || 0.3;
        const distanceStress = Math.sqrt(
          Math.pow(parseFloat(item.x) || 0, 2) +
          Math.pow(parseFloat(item.y) || 0, 2) +
          Math.pow(parseFloat(item.z) || 0, 2)
        ) / 3;
        
        const amplifiedStress = baseStress * stressAmp + distanceStress * pullFactor * 0.5;
        const finalStress = Math.max(0.05, Math.min(1.0, amplifiedStress));
        
        return {
          index: item.vertex_index !== undefined ? item.vertex_index : idx,
          x: parseFloat(item.x) || 0,
          y: parseFloat(item.y) || 0,
          z: parseFloat(item.z) || 0,
          stress: finalStress,
          direction: pullFactor > 0.5 ? 'tension' : (item.stress_direction || 'compression')
        };
      });

      const stressValues = vertices.map(v => v.stress);
      const minStress = stressValues.length > 0 ? Math.min(...stressValues) : 0.1;
      const maxStress = stressValues.length > 0 ? Math.max(...stressValues) : 0.9;

      ctx.body = {
        code: 0,
        message: deformation.is_breaking ? '危险！结构即将断裂！' : (pullFactor > 0 ? '正在受力变形' : 'success'),
        data: {
          structure: {
            id: structure.id,
            name: structure.name,
            model_path: structure.model_path,
            version: structure.model_version,
            vertex_count: structure.vertex_count
          },
          parameters: {
            angle_x,
            angle_y,
            force,
            pull_force
          },
          deformation,
          vertices,
          stress_range: {
            min: minStress,
            max: maxStress
          },
          metadata: {
            data_source: dataSource,
            version_mismatch: versionCheck.mismatch,
            client_version: model_version,
            server_version: structure.model_version,
            points_count: vertices.length,
            clipped: stressData.length !== vertices.length,
            is_deforming: pullFactor > 0,
            is_breaking: deformation.is_breaking
          }
        }
      };
    } catch (error) {
      console.error('Error fetching stress data:', error);
      
      const fallbackPullForce = Math.max(0, Math.min(100, parseFloat(ctx.query.pull_force) || 0));
      const fallbackDeformation = MeshController.calculateDeformation(fallbackPullForce, 'default');
      
      const defaultVertices = MeshModel.generateDefaultStressData(50).map((item, idx) => ({
        index: idx,
        x: item.x,
        y: item.y,
        z: item.z,
        stress: Math.min(1.0, item.stress_value * (1 + fallbackDeformation.pull_factor * 1.5)),
        direction: fallbackDeformation.pull_factor > 0.5 ? 'tension' : item.stress_direction
      }));

      ctx.body = {
        code: 0,
        message: 'Fallback response due to server error',
        data: {
          structure: {
            id: 1,
            name: '默认结构',
            model_path: null
          },
          parameters: {
            pull_force: fallbackPullForce
          },
          deformation: fallbackDeformation,
          vertices: defaultVertices,
          stress_range: {
            min: 0.1,
            max: 0.9
          },
          metadata: {
            data_source: 'emergency_fallback',
            error: error.message
          }
        }
      };
    }
  }
}

module.exports = MeshController;
