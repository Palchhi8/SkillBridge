const UserSkill = require('../models/UserSkill');
const User = require('../models/User');

exports.getAllSkills = async (req, res, next) => {
  try {
    const { sort, proficiency, search } = req.query;
    const userId = req.user.id;
    let query = { user: userId };

    if (proficiency) {
      const levels = proficiency.split(',').map(Number);
      if (levels.length === 2) {
        query.proficiency = { $gte: levels[0], $lte: levels[1] };
      }
    }

    if (search) {
      query.skillName = { $regex: search, $options: 'i' };
    }

    let sortOptions = {};
    switch (sort) {
      case 'proficiency':
        sortOptions = { proficiency: -1, skillName: 1 };
        break;
      case 'name':
        sortOptions = { skillName: 1 };
        break;
      case 'recent':
        sortOptions = { updatedAt: -1 };
        break;
      case 'validation':
        sortOptions = { lastValidated: -1 };
        break;
      default:
        sortOptions = { proficiency: -1, updatedAt: -1 };
    }

    const skills = await UserSkill.find(query).sort(sortOptions);

    
    const summary = await UserSkill.getUserSkillSummary(userId);
    const summaryData = summary[0] || {
      totalSkills: 0,
      averageProficiency: 0,
      expertSkills: 0,
      intermediateSkills: 0,
      beginnerSkills: 0,
      recentlyValidated: 0
    };

    res.status(200).json({
      success: true,
      count: skills.length,
      data: skills,
      summary: summaryData
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};


exports.getSkill = async (req, res, next) => {
  try {
    const skill = await UserSkill.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!skill) {
      return res.status(404).json({
        success: false,
        message: 'Skill not found'
      });
    }

    res.status(200).json({
      success: true,
      data: skill
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.addSkill = async (req, res, next) => {
  try {
    const { skillName, proficiency } = req.body;

    if (!skillName || proficiency === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Skill name and proficiency are required'
      });
    }

    // Validate proficiency range according to UserSkill model
    if (proficiency < 0 || proficiency > 5) {
      return res.status(400).json({
        success: false,
        message: 'Proficiency must be between 0 and 5'
      });
    }

    // Validate skillName length
    if (skillName.trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Skill name cannot be more than 100 characters'
      });
    }

 
    const existingSkill = await UserSkill.findOne({
      user: req.user.id,
      skillName: { $regex: new RegExp(skillName.trim(), 'i') }
    });

    if (existingSkill) {
      return res.status(400).json({
        success: false,
        message: 'Skill already exists. Use update endpoint to modify proficiency.'
      });
    }

    const skill = await UserSkill.create({
      user: req.user.id,
      skillName: skillName.trim(),
      proficiency,
      lastValidated: new Date()
    });

  
    await User.findByIdAndUpdate(
      req.user.id,
      { $push: { skills: skill._id } }
    );

    res.status(201).json({
      success: true,
      message: 'Skill added successfully',
      data: skill
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.updateSkill = async (req, res, next) => {
  try {
    const { proficiency } = req.body;

    if (proficiency === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Proficiency is required'
      });
    }

    // Validate proficiency range according to UserSkill model
    if (proficiency < 0 || proficiency > 5) {
      return res.status(400).json({
        success: false,
        message: 'Proficiency must be between 0 and 5'
      });
    }

    const skill = await UserSkill.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!skill) {
      return res.status(404).json({
        success: false,
        message: 'Skill not found'
      });
    }

    await skill.updateProficiency(proficiency, 'manual_update');

    res.status(200).json({
      success: true,
      message: 'Skill updated successfully',
      data: skill
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};


exports.validateSkill = async (req, res, next) => {
  try {
    const { source } = req.body;

    const skill = await UserSkill.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!skill) {
      return res.status(404).json({
        success: false,
        message: 'Skill not found'
      });
    }

    await skill.validateSkill(source || 'manual');

    res.status(200).json({
      success: true,
      message: 'Skill validated successfully',
      data: skill
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.deleteSkill = async (req, res, next) => {
  try {
    const skill = await UserSkill.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!skill) {
      return res.status(404).json({
        success: false,
        message: 'Skill not found'
      });
    }

    await User.findByIdAndUpdate(
      req.user.id,
      { $pull: { skills: skill._id } }
    );

    await skill.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Skill deleted successfully'
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getSkillsNeedingValidation = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;
    
    const skills = await UserSkill.findNeedingValidation(
      req.user.id, 
      parseInt(days)
    );

    res.status(200).json({
      success: true,
      count: skills.length,
      data: skills,
      message: `Skills not validated in the last ${days} days`
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getSkillsByProficiency = async (req, res, next) => {
  try {
    const { minLevel = 0, maxLevel = 5 } = req.query;

    const skills = await UserSkill.findByProficiencyRange(
      req.user.id,
      parseFloat(minLevel),
      parseFloat(maxLevel)
    );

    res.status(200).json({
      success: true,
      count: skills.length,
      data: skills,
      filters: {
        minLevel: parseFloat(minLevel),
        maxLevel: parseFloat(maxLevel)
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.bulkAddSkills = async (req, res, next) => {
  try {
    const { skills } = req.body;

    if (!Array.isArray(skills) || skills.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Skills array is required and must not be empty'
      });
    }

    const userId = req.user.id;
    const addedSkills = [];
    const errors = [];

    for (const skillData of skills) {
      try {
        const { skillName, proficiency } = skillData;

        if (!skillName || proficiency === undefined) {
          errors.push({
            skillName: skillName || 'Unknown',
            error: 'Skill name and proficiency are required'
          });
          continue;
        }

       
        const existingSkill = await UserSkill.findOne({
          user: userId,
          skillName: { $regex: new RegExp(skillName.trim(), 'i') }
        });

        if (existingSkill) {
          errors.push({
            skillName,
            error: 'Skill already exists'
          });
          continue;
        }

       
        const skill = await UserSkill.create({
          user: userId,
          skillName: skillName.trim(),
          proficiency,
          lastValidated: new Date()
        });

        addedSkills.push(skill);

      } catch (error) {
        errors.push({
          skillName: skillData.skillName || 'Unknown',
          error: error.message
        });
      }
    }

 
    if (addedSkills.length > 0) {
      await User.findByIdAndUpdate(
        userId,
        { $push: { skills: { $each: addedSkills.map(s => s._id) } } }
      );
    }

    res.status(201).json({
      success: true,
      message: `${addedSkills.length} skills added successfully`,
      data: {
        addedSkills,
        errors: errors.length > 0 ? errors : undefined,
        summary: {
          attempted: skills.length,
          successful: addedSkills.length,
          failed: errors.length
        }
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getSkillSuggestions = async (req, res, next) => {
  try {
    const { query } = req.query;

    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Query parameter is required'
      });
    }

    const suggestions = await UserSkill.findSimilarSkills(query, req.user.id);

    res.status(200).json({
      success: true,
      count: suggestions.length,
      data: suggestions.map(skill => ({
        skillName: skill.skillName,
        averageProficiency: skill.proficiency
      })),
      query
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

