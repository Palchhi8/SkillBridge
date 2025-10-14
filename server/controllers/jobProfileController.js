const JobProfile = require('../models/JobProfile');
const User = require('../models/User');

exports.createJobProfile = async (req, res, next) => {
  try {
    const { inputMode, rawJDText, rawResumeText } = req.body;

    if (!inputMode) {
      return res.status(400).json({
        success: false,
        message: 'Input mode is required'
      });
    }

    // Validate inputMode enum according to JobProfile model
    const validInputModes = ['JD_Only', 'Resume_Only', 'Both'];
    if (!validInputModes.includes(inputMode)) {
      return res.status(400).json({
        success: false,
        message: `Invalid input mode. Must be one of: ${validInputModes.join(', ')}`
      });
    }

    // Validate required fields based on inputMode
    if ((inputMode === 'JD_Only' || inputMode === 'Both') && !rawJDText) {
      return res.status(400).json({
        success: false,
        message: 'Job description text is required for this input mode'
      });
    }

    if ((inputMode === 'Resume_Only' || inputMode === 'Both') && !rawResumeText) {
      return res.status(400).json({
        success: false,
        message: 'Resume text is required for this input mode'
      });
    }

    const jobProfile = await JobProfile.create({
      user: req.user.id,
      inputMode,
      rawJDText: rawJDText || null,
      rawResumeText: rawResumeText || null
    });

    
    const analysisResult = await performAnalysis(jobProfile);

    Object.assign(jobProfile, analysisResult);
    await jobProfile.save();

    res.status(201).json({
      success: true,
      message: 'Job profile created and analyzed successfully',
      data: jobProfile
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};


exports.getJobProfiles = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, inputMode, sortBy = 'createdAt' } = req.query;
    
    let query = { user: req.user.id };
    if (inputMode) {
      query.inputMode = inputMode;
    }

    let sortOptions = {};
    switch (sortBy) {
      case 'score':
        sortOptions = { analysisScore: -1 };
        break;
      case 'createdAt':
        sortOptions = { createdAt: -1 };
        break;
      case 'updatedAt':
        sortOptions = { updatedAt: -1 };
        break;
      default:
        sortOptions = { createdAt: -1 };
    }

    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    const skip = (pageNumber - 1) * limitNumber;

    const jobProfiles = await JobProfile.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNumber)
      .select('-rawJDText -rawResumeText'); 

    const total = await JobProfile.countDocuments(query);

    res.status(200).json({
      success: true,
      count: jobProfiles.length,
      pagination: {
        page: pageNumber,
        limit: limitNumber,
        total,
        pages: Math.ceil(total / limitNumber)
      },
      data: jobProfiles
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getJobProfile = async (req, res, next) => {
  try {
    const jobProfile = await JobProfile.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!jobProfile) {
      return res.status(404).json({
        success: false,
        message: 'Job profile not found'
      });
    }

    res.status(200).json({
      success: true,
      data: jobProfile
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.updateJobProfile = async (req, res, next) => {
  try {
    const { rawJDText, rawResumeText } = req.body;

    const jobProfile = await JobProfile.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!jobProfile) {
      return res.status(404).json({
        success: false,
        message: 'Job profile not found'
      });
    }

    if (rawJDText !== undefined) {
      jobProfile.rawJDText = rawJDText;
    }
    if (rawResumeText !== undefined) {
      jobProfile.rawResumeText = rawResumeText;
    }

    const validationError = validateInputMode(
      jobProfile.inputMode, 
      jobProfile.rawJDText, 
      jobProfile.rawResumeText
    );
    
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

  
    const analysisResult = await performAnalysis(jobProfile);
    Object.assign(jobProfile, analysisResult);

    await jobProfile.save();

    res.status(200).json({
      success: true,
      message: 'Job profile updated and re-analyzed successfully',
      data: jobProfile
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};


exports.deleteJobProfile = async (req, res, next) => {
  try {
    const jobProfile = await JobProfile.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!jobProfile) {
      return res.status(404).json({
        success: false,
        message: 'Job profile not found'
      });
    }

    const user = await User.findById(req.user.id);
    if (user.currentJobProfile && user.currentJobProfile.toString() === req.params.id) {

      user.currentJobProfile = null;
      await user.save();
    }

    await jobProfile.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Job profile deleted successfully'
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};
exports.setCurrentJobProfile = async (req, res, next) => {
  try {
    const jobProfile = await JobProfile.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!jobProfile) {
      return res.status(404).json({
        success: false,
        message: 'Job profile not found'
      });
    }

    await User.findByIdAndUpdate(
      req.user.id,
      { currentJobProfile: req.params.id }
    );

    res.status(200).json({
      success: true,
      message: 'Job profile set as current successfully',
      data: jobProfile
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

exports.getAnalysisSummary = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const stats = await JobProfile.aggregate([
      { $match: { user: userId } },
      {
        $group: {
          _id: null,
          totalProfiles: { $sum: 1 },
          averageScore: { $avg: '$analysisScore' },
          highestScore: { $max: '$analysisScore' },
          inputModeBreakdown: {
            $push: '$inputMode'
          }
        }
      }
    ]);

    const summaryData = stats[0] || {
      totalProfiles: 0,
      averageScore: 0,
      highestScore: 0,
      inputModeBreakdown: []
    };
    const inputModeCount = {};
    summaryData.inputModeBreakdown.forEach(mode => {
      inputModeCount[mode] = (inputModeCount[mode] || 0) + 1;
    });

    const recentProfiles = await JobProfile.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('inputMode analysisScore createdAt');

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalProfiles: summaryData.totalProfiles,
          averageScore: Math.round(summaryData.averageScore * 100) / 100,
          highestScore: summaryData.highestScore,
          inputModeDistribution: inputModeCount
        },
        recentProfiles
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server Error" });
  }
};
const validateInputMode = (inputMode, rawJDText, rawResumeText) => {
  switch (inputMode) {
    case 'RESUME_ONLY':
      if (!rawResumeText) {
        return 'Resume text is required for RESUME_ONLY mode';
      }
      break;
    case 'JD_ONLY':
      if (!rawJDText) {
        return 'Job description text is required for JD_ONLY mode';
      }
      break;
    case 'BOTH':
      if (!rawJDText || !rawResumeText) {
        return 'Both job description and resume text are required for BOTH mode';
      }
      break;
    default:
      return 'Invalid input mode. Must be BOTH, RESUME_ONLY, or JD_ONLY';
  }
  return null;
};

const performAnalysis = async (jobProfile) => {
  try {
    const analysis = {
      analysisScore: 0,
      grammaticalErrors: [],
      tailoringSuggestions: [],
      missingSkills: []
    };
    switch (jobProfile.inputMode) {
      case 'BOTH':
    
        analysis.analysisScore = calculateATSScore(jobProfile.rawResumeText, jobProfile.rawJDText);
        analysis.grammaticalErrors = extractGrammaticalErrors(jobProfile.rawResumeText);
        analysis.tailoringSuggestions = generateTailoringSuggestions(jobProfile.rawResumeText, jobProfile.rawJDText);
        analysis.missingSkills = extractMissingSkills(jobProfile.rawResumeText, jobProfile.rawJDText);
        break;

      case 'RESUME_ONLY':
       
        analysis.analysisScore = calculateResumeQualityScore(jobProfile.rawResumeText);
        analysis.grammaticalErrors = extractGrammaticalErrors(jobProfile.rawResumeText);
        analysis.tailoringSuggestions = generateGeneralResumeSuggestions(jobProfile.rawResumeText);
        break;

      case 'JD_ONLY':
        
        analysis.analysisScore = calculateJDAnalysisScore(jobProfile.rawJDText);
        analysis.missingSkills = extractJDSkills(jobProfile.rawJDText);
        break;
    }

    return analysis;

  } catch (error) {
  
    return {
      analysisScore: 50,
      grammaticalErrors: ['Analysis service temporarily unavailable'],
      tailoringSuggestions: [],
      missingSkills: []
    };
  }
};
const calculateATSScore = (resumeText, jdText) => {
  const resumeWords = resumeText.toLowerCase().split(/\s+/);
  const jdWords = jdText.toLowerCase().split(/\s+/);
  const commonWords = resumeWords.filter(word => jdWords.includes(word) && word.length > 3);
  return Math.min(90, Math.max(30, (commonWords.length / jdWords.length) * 100));
};

const calculateResumeQualityScore = (resumeText) => {
  
  const wordCount = resumeText.split(/\s+/).length;
  const sections = (resumeText.match(/experience|education|skills|projects/gi) || []).length;
  return Math.min(95, Math.max(40, (wordCount / 10) + (sections * 10)));
};

const calculateJDAnalysisScore = (jdText) => {
  const keyElements = (jdText.match(/requirements|responsibilities|qualifications|experience/gi) || []).length;
  const wordCount = jdText.split(/\s+/).length;
  return Math.min(90, Math.max(50, (keyElements * 15) + (wordCount / 20)));
};

const extractGrammaticalErrors = (text) => {
  const errors = [];
  if (text.includes(' i ')) errors.push("Use 'I' instead of 'i' for first person pronoun");
  if (text.includes(' teh ')) errors.push("Spelling error: 'teh' should be 'the'");
  return errors.slice(0, 5);
};

const generateTailoringSuggestions = (resumeText, jdText) => {
  return [
    {
      section: 'Skills',
      originalText: 'JavaScript, React',
      suggestedText: 'JavaScript, React.js, Node.js',
      reason: 'Job description emphasizes Node.js experience',
      priority: 'High'
    }
  ];
};

const generateGeneralResumeSuggestions = (resumeText) => {
  return [
    {
      section: 'Summary',
      originalText: resumeText.substring(0, 50) + '...',
      suggestedText: 'Consider adding quantifiable achievements',
      reason: 'Metrics make your resume more compelling',
      priority: 'Medium'
    }
  ];
};

const extractMissingSkills = (resumeText, jdText) => {
  const jdSkills = ['React', 'Node.js', 'MongoDB', 'AWS', 'Docker'];
  const resumeText_lower = resumeText.toLowerCase();
  return jdSkills.filter(skill => !resumeText_lower.includes(skill.toLowerCase()));
};

const extractJDSkills = (jdText) => {
  const commonSkills = ['JavaScript', 'Python', 'Java', 'React', 'Node.js', 'SQL', 'AWS', 'Docker'];
  const jdText_lower = jdText.toLowerCase();
  return commonSkills.filter(skill => jdText_lower.includes(skill.toLowerCase()));
};

