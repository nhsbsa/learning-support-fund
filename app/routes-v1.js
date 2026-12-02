// External dependencies
const express = require('express');
const router = express.Router();

// Ministry of Justice Assets

// Add your routes here - above the module.exports line





// clear session data - link in footer
router.post('/clear-session-data/', (req, res) => {
    req.session.data = {}
    res.render('index')
})


// ================================
// Version number variables
// ================================

// V9 Public
router.get('/lsf-public/v9/:page', (req, res) => {
    const number = 'v9';
    const templatePath = `lsf-public/v9/${req.params.page}`;
    res.locals.number = number;
    res.render(templatePath, { number });
});








//------------------------------------------------------------------------------------------------------------------
//------------------------------------------------------------------------------------------------------------------
// Inside V9 -- Dependencies for SEN Evidence Journey

const senView = (page) => `lsf-public/v9/SEN_evidence/${page}`

const multer = require('multer')
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } })

function ageOnCutoff (day, month, year) {
  const dob = new Date(Date.UTC(year, month - 1, day))
  const cutoff = new Date(Date.UTC(2026, 8, 1))
  let age = cutoff.getUTCFullYear() - dob.getUTCFullYear()
  if (new Date(Date.UTC(2026, dob.getUTCMonth(), dob.getUTCDate())) > cutoff) age--
  return age
}

function validDate (day, month, year) {
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === Number(year) && date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day)
}

function values (req) {
  const data = req.session.data
  return { childFullName: data['child-full-name'] || '', day: data['child-dob-day'] || '', month: data['child-dob-month'] || '', year: data['child-dob-year'] || '' }
}

function journey (req) {
  const data = req.session.data
  return ageOnCutoff(data['child-dob-day'], data['child-dob-month'], data['child-dob-year']) >= 15 ? '15-to-17' : 'under-15'
}

function overviewPath (req) { return journey(req) === '15-to-17' ? '/evidence-overview-15-to-17' : '/evidence-overview-under-15' }
function uploadPath (req) { return journey(req) === '15-to-17' ? '/upload-evidence-15-to-17' : '/upload-evidence-under-15' }
function relationshipEvidence (type) { return ['Birth certificate', 'Adoption certificate'].includes(type) }
function senEvidence (type) { return ['Education, Health and Care (EHC) plan', 'Statement of Special Educational Needs (SEN)', 'Signed letter from school or college confirming SEN registration'].includes(type) }
function formattedDob (data) {
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December']
  return data['child-dob-day'] ? `${Number(data['child-dob-day'])} ${months[Number(data['child-dob-month']) - 1]} ${data['child-dob-year']}` : 'Not provided'
}

router.get('/', (req, res) => res.redirect('/sen'))
router.get('/clear-data', (req, res) => req.session.destroy(() => res.redirect('/sen')))
router.get('/sen', (req, res) => {
 const data = req.session.data || {}
 return res.render(senView('sen'), {
   parentalSupportApplicationStatus:
     data['parental-support-application-status'],
   trainingGrantApplicationStatus:
     data['training-grant-application-status'] || 'Pending approval'
 })
})
router.get('/sen-parental-support-status', (req, res) => res.render(senView('sen-parental-support-status'), {
  parentalSupportApplicationStatus: req.session.data['parental-support-application-status'] || 'Not started',
  trainingGrantApplicationStatus: req.session.data['training-grant-application-status'] || 'Pending approval'
}))
router.get('/before-you-start', (req, res) => res.render(senView('before-you-start')))

router.get('/parental-support', (req, res) => res.render(senView('parental-support')))
router.post('/parental-support', (req, res) => {
  const answer = req.body['has-dependent-child']
  req.session.data['has-dependent-child'] = answer
  if (!answer) return res.render(senView('parental-support'), { error: { field: 'dependent-child-yes', message: 'Select whether you have parental responsibility for a child' } })
  return res.redirect(answer === 'yes' ? '/child-details' : '/parental-support-not-eligible')
})
router.get('/parental-support-not-eligible', (req, res) => res.render(senView('parental-support-not-eligible')))

router.get('/child-details', (req, res) => res.render(senView('child-details'), { values: values(req) }))
router.post('/child-details', (req, res) => {
  const name = (req.body['child-full-name'] || '').trim()
  const day = req.body['child-dob-day']; const month = req.body['child-dob-month']; const year = req.body['child-dob-year']
  const error = (field, message) => res.render(senView('child-details'), { values: { childFullName: name, day, month, year }, error: { field, message } })
  if (!name) return error('child-full-name', "Enter the child's name")
  if (!day || !month || !year) return error('child-dob-day', "Enter the child's date of birth")
  if (!validDate(day, month, year)) return error('child-dob-day', 'Enter a real date of birth')
  const age = ageOnCutoff(day, month, year)
  if (age < 0 || age > 17) return error('child-dob-day', "Child's date of birth must be before 1 September 2026")
  Object.assign(req.session.data, { 'child-full-name': name, 'child-dob-day': day, 'child-dob-month': month, 'child-dob-year': year, 'uploaded-evidence': [] })
  return res.redirect(overviewPath(req))
})

//function renderOverview (req, res, template, error) { res.render(template, { uploadedEvidence: req.session.data['uploaded-evidence'] || [], error }) }

function renderOverview (req, res, template, error) {

  return res.render(senView(template), {

    uploadedEvidence: req.session.data['uploaded-evidence'] || [],

    error

  })

}

function renderUpload (res, template, error) {

  return res.render(senView(template), { error })

}
 


router.get('/evidence-overview-under-15', (req, res) => journey(req) === 'under-15' ? renderOverview(req, res, 'evidence-overview-under-15') : res.redirect(overviewPath(req)))
router.get('/evidence-overview-15-to-17', (req, res) => journey(req) === '15-to-17' ? renderOverview(req, res, 'evidence-overview-15-to-17') : res.redirect(overviewPath(req)))
router.post('/evidence-overview/continue', (req, res) => {
  const evidence = req.session.data['uploaded-evidence'] || []
  const template = journey(req) === '15-to-17' ? 'evidence-overview-15-to-17' : 'evidence-overview-under-15'
  if (!evidence.some(item => relationshipEvidence(item.type))) return renderOverview(req, res, template, 'Upload a birth certificate or adoption certificate')
  if (journey(req) === '15-to-17' && !evidence.some(item => senEvidence(item.type))) return renderOverview(req, res, template, 'Upload evidence of special educational needs')
  return res.redirect('/check-answers')
})

function renderUpload (res, template, error) { return res.render(senView(template), { error }) }
function processUpload (req, res, template, allowed) {
  const type = req.body['evidence-type']; const file = req.file
  if (!allowed.includes(type)) return renderUpload(res, template, { field: 'evidence-type', message: 'Select a type of evidence shown on this page' })
  if (!file) return renderUpload(res, template, { field: 'evidence-file', message: 'Select a file to upload' })
  req.session.data['uploaded-evidence'] = req.session.data['uploaded-evidence'] || []
  req.session.data['uploaded-evidence'].push({ type, fileName: file.originalname })
  return res.redirect(overviewPath(req))
}
router.get('/upload-evidence-under-15', (req, res) => journey(req) === 'under-15' ? renderUpload(res, 'upload-evidence-under-15') : res.redirect(uploadPath(req)))
router.post('/upload-evidence-under-15', upload.single('evidence-file'), (req, res) => processUpload(req, res, 'upload-evidence-under-15', ['Birth certificate', 'Adoption certificate']))
router.get('/upload-evidence-15-to-17', (req, res) => journey(req) === '15-to-17' ? renderUpload(res, 'upload-evidence-15-to-17') : res.redirect(uploadPath(req)))
router.post('/upload-evidence-15-to-17', upload.single('evidence-file'), (req, res) => processUpload(req, res, 'upload-evidence-15-to-17', ['Birth certificate', 'Adoption certificate', 'Education, Health and Care (EHC) plan', 'Statement of Special Educational Needs (SEN)', 'Signed letter from school or college confirming SEN registration']))
router.post('/remove-evidence/:index', (req, res) => { const list = req.session.data['uploaded-evidence'] || []; list.splice(Number(req.params.index), 1); return res.redirect(overviewPath(req)) })

router.get('/check-answers', (req, res) => { const data = req.session.data; res.render(senView('check-answers'), { evidenceOverviewPath: overviewPath(req), answers: { parentalResponsibility: data['has-dependent-child'] === 'yes' ? 'Yes' : 'No', childName: data['child-full-name'] || 'Not provided', childDob: formattedDob(data), evidenceFile: (data['uploaded-evidence'] || []).map(item => `${item.type} – ${item.fileName}`).join(', ') || 'Not provided' } }) })
router.get('/student-declaration', (req, res) => res.render(senView('student-declaration'), { values: {} }))
router.post('/submit-student-declaration', (req, res) => {
  // Prototype Kit stores submitted fields in session data. Reading both locations
  // keeps this route working whether the field is posted directly or captured by Kit.
  const sessionData = req.session.data || (req.session.data = {})
  const acceptDeclaration = (req.body && (req.body['accept-declaration'] || req.body.acceptDeclaration)) || sessionData['accept-declaration'] || sessionData.acceptDeclaration
  const acceptedValues = ['yes', 'on', 'true', true]
  if (!acceptedValues.includes(acceptDeclaration)) {
    return res.render(senView('student-declaration'), {
      values: { acceptDeclaration },
      error: { text: 'Accept the declaration before submitting your claim', href: '#accept-declaration', message: 'Accept the declaration before submitting your claim' }
    })
  }
  sessionData['parental-support-application-status'] = 'Pending approval'
  return res.redirect('/application-completed')
})
router.get('/application-completed', (req, res) => {
  if (req.query['accept-declaration'] === 'yes') {
    const sessionData = req.session.data || (req.session.data = {})
    sessionData['parental-support-application-status'] = 'Pending approval'
  }
  return res.render(senView('application-completed'))
})

//---------------------------------------------------------------------
//---------------------------------------------------------------------








// V8 Public
router.get('/lsf-public/v8/:page', (req, res) => {
    const number = 'v8';
    const templatePath = `lsf-public/v8/${req.params.page}`;
    res.locals.number = number;
    res.render(templatePath, { number });
});

// V7 Public
router.get('/lsf-public/v7/:page', (req, res) => {
    const number = 'v7';
    const templatePath = `lsf-public/v7/${req.params.page}`;
    res.locals.number = number;
    res.render(templatePath, { number });
});

// V6 Public
router.get('/lsf-public/v6/:page', (req, res) => {
    const number = 'v6';
    const templatePath = `lsf-public/v6/${req.params.page}`;
    res.locals.number = number;
    res.render(templatePath, { number });
});

// V5 Public
router.get('/lsf-public/v5/:page', (req, res) => {
    const number = 'v5';
    const templatePath = `lsf-public/v5/${req.params.page}`;
    res.locals.number = number;
    res.render(templatePath, { number });
});

// V4 Public
router.get('/lsf-public/v4/:page', (req, res) => {
    const number = 'v4';
    const templatePath = `lsf-public/v4/${req.params.page}`;
    res.locals.number = number;
    res.render(templatePath, { number });
});

// ================================
// Routes for LSF Portal
// ================================
router.use('/lsf-portal/v10', require('./views/lsf-portal/v10/_routes'));
router.use('/lsf-portal/v9', require('./views/lsf-portal/v9/_routes'));
router.use('/lsf-portal/v8', require('./views/lsf-portal/v8/_routes'));
router.use('/lsf-portal/v7-demo', require('./views/lsf-portal/v7-demo/_routes'));
router.use('/lsf-portal/v7', require('./views/lsf-portal/v7/_routes'));
router.use('/lsf-portal/v6', require('./views/lsf-portal/v6/_routes'));
router.use('/lsf-portal/v5', require('./views/lsf-portal/v5/_routes'));
router.use('/lsf-portal/v4', require('./views/lsf-portal/v4/_routes'));
router.use('/lsf-portal/v3', require('./views/lsf-portal/v3/_routes'));
router.use('/lsf-portal/v2', require('./views/lsf-portal/v2/_routes'));
router.use('/lsf-portal/v1', require('./views/lsf-portal/v1/_routes'));

// ================================
// Routes for LSF Public
// ================================
router.use('/lsf-public/v9', require('./views/lsf-public/v9/_routes'));
router.use('/lsf-public/v8', require('./views/lsf-public/v8/_routes'));
router.use('/lsf-public/v7-demo', require('./views/lsf-public/v7-demo/_routes'));
router.use('/lsf-public/v7', require('./views/lsf-public/v7/_routes'));
router.use('/lsf-public/v6', require('./views/lsf-public/v6/_routes'));
router.use('/lsf-public/v5', require('./views/lsf-public/v5/_routes'));
router.use('/lsf-public/v4', require('./views/lsf-public/v4/_routes'));
router.use('/lsf-public/v3', require('./views/lsf-public/v3/_routes'));
router.use('/lsf-public/v2', require('./views/lsf-public/v2/_routes'));
router.use('/lsf-public/v1', require('./views/lsf-public/v1/_routes'));

// ================================
// Routes for LSF Web
// ================================
router.use('/lsf-web/v6/admin-view', require('./views/lsf-web/v6/_routes'));
router.use('/lsf-web/v6', require('./views/lsf-web/v6/_routes'));
router.use('/lsf-web/v5/admin-view', require('./views/lsf-web/v5/_routes'));
router.use('/lsf-web/v5', require('./views/lsf-web/v5/_routes'));
router.use('/lsf-web/v4', require('./views/lsf-web/v4/_routes'));
router.use('/lsf-web/v3', require('./views/lsf-web/v3/_routes'));
router.use('/lsf-web/v2', require('./views/lsf-web/v2/_routes'));
router.use('/lsf-web/v1', require('./views/lsf-web/v1/_routes'));

module.exports = router;
