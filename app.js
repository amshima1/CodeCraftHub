const express = require('express');
const path = require('path');
const { writeFile, readFile } = require('fs/promises');

const app = express();
const PORT = 5000;
const COURSES_FILE = path.join(__dirname, 'courses.json');
const ALLOWED_STATUSES = ['Not Started', 'In Progress', 'Completed'];

app.use(express.json());

// Keep file operations in order so simultaneous requests cannot overwrite each other.
let courseStoreQueue = Promise.resolve();

function withCourseStore(operation) {
  const result = courseStoreQueue.then(operation);
  courseStoreQueue = result.catch(() => undefined);
  return result;
}

class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Express 4 does not automatically forward rejected async route handlers.
function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

async function readCourses() {
  const contents = await readFile(COURSES_FILE, 'utf8');
  const courses = JSON.parse(contents);

  if (!Array.isArray(courses)) {
    throw new Error('courses.json must contain an array.');
  }

  return courses;
}

async function writeCourses(courses) {
  const contents = `${JSON.stringify(courses, null, 2)}\n`;
  await writeFile(COURSES_FILE, contents, 'utf8');
}

function validateCourse(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Request body must be a JSON object.');
  }

  const errors = [];
  const { name, description, target_date: targetDate, status } = body;

  if (typeof name !== 'string' || name.trim() === '') {
    errors.push('name is required and must be a non-empty string.');
  }

  if (typeof description !== 'string' || description.trim() === '') {
    errors.push('description is required and must be a non-empty string.');
  }

  if (
    typeof targetDate !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(targetDate) ||
    Number.isNaN(Date.parse(`${targetDate}T00:00:00.000Z`)) ||
    new Date(`${targetDate}T00:00:00.000Z`).toISOString().slice(0, 10) !== targetDate
  ) {
    errors.push('target_date is required and must be a valid date in YYYY-MM-DD format.');
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    errors.push(`status is required and must be one of: ${ALLOWED_STATUSES.join(', ')}.`);
  }

  if (errors.length > 0) {
    throw new AppError(400, errors.join(' '));
  }

  return {
    name: name.trim(),
    description: description.trim(),
    target_date: targetDate,
    status,
  };
}

function parseCourseId(idParam) {
  const id = Number(idParam);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new AppError(400, 'Course id must be a positive integer.');
  }
  return id;
}

app.get('/', (req, res) => {
  res.type('html').send(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>CodeCraftHub</title>
  </head>
  <body>
    <main>
      <h1>CodeCraftHub</h1>
      <p>Your Personal Learning Goal Tracker</p>
      <a href="/api/courses">View all courses</a>
    </main>
  </body>
</html>`);
});

app.post('/api/courses', asyncHandler(async (req, res) => {
  const courseDetails = validateCourse(req.body);

  await withCourseStore(async () => {
    const courses = await readCourses();
    const highestId = courses.reduce((highest, course) => (
      Number.isSafeInteger(course.id) && course.id > highest ? course.id : highest
    ), 0);

    if (highestId >= Number.MAX_SAFE_INTEGER) {
      throw new Error('A new course id cannot be generated safely.');
    }

    const course = {
      id: highestId + 1,
      ...courseDetails,
      created_at: new Date().toISOString(),
    };

    courses.push(course);
    await writeCourses(courses);
    res.status(201).json(course);
  });
}));

app.get('/api/courses', asyncHandler(async (req, res) => {
  await withCourseStore(async () => {
    res.json(await readCourses());
  });
}));

app.get('/api/courses/:id', asyncHandler(async (req, res) => {
  const id = parseCourseId(req.params.id);

  await withCourseStore(async () => {
    const courses = await readCourses();
    const course = courses.find((item) => item.id === id);

    if (!course) {
      throw new AppError(404, 'Course not found.');
    }

    res.json(course);
  });
}));

app.put('/api/courses/:id', asyncHandler(async (req, res) => {
  const id = parseCourseId(req.params.id);
  const courseDetails = validateCourse(req.body);

  await withCourseStore(async () => {
    const courses = await readCourses();
    const courseIndex = courses.findIndex((item) => item.id === id);

    if (courseIndex === -1) {
      throw new AppError(404, 'Course not found.');
    }

    const updatedCourse = {
      ...courses[courseIndex],
      ...courseDetails,
    };

    courses[courseIndex] = updatedCourse;
    await writeCourses(courses);
    res.json(updatedCourse);
  });
}));

app.delete('/api/courses/:id', asyncHandler(async (req, res) => {
  const id = parseCourseId(req.params.id);

  await withCourseStore(async () => {
    const courses = await readCourses();
    const courseIndex = courses.findIndex((item) => item.id === id);

    if (courseIndex === -1) {
      throw new AppError(404, 'Course not found.');
    }

    courses.splice(courseIndex, 1);
    await writeCourses(courses);
    res.json({ message: 'Course deleted successfully.' });
  });
}));

// Return a useful 404 for paths that are not part of this API.
app.use((req, res, next) => {
  next(new AppError(404, 'Route not found.'));
});

// Send client-friendly errors, and log unexpected file or server errors.
app.use((error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Request body contains invalid JSON.' });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.status).json({ error: error.message });
    return;
  }

  console.error('API error:', error);
  res.status(500).json({ error: 'An internal server error occurred.' });
});

async function startServer() {
  try {
    // Create the data file only when it is missing; leave existing courses untouched.
    await writeFile(COURSES_FILE, '[]\n', { encoding: 'utf8', flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') {
      console.error('Could not create or access courses.json:', error);
      process.exitCode = 1;
      return;
    }
  }

  app.listen(PORT, () => {
    console.log(`CodeCraftHub API is running at http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
