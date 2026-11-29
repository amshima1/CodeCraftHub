# CodeCraftHub – Your Personal Learning Goal Tracker

## Project overview

CodeCraftHub is a small learning goal tracker API built with Node.js and Express. It lets you create and manage courses that represent learning goals, record target completion dates, and track progress using a status. Course records are stored in a local JSON file instead of a database.

The homepage is available at `http://localhost:5000/` and links to the list of courses.

## Features

- Create learning goals.
- View all learning goals or a single goal.
- Update and delete learning goals.
- Track target completion dates and progress statuses.
- Store course records in `courses.json`.
- Validate required input, date format, and allowed statuses.
- Return helpful errors for invalid requests and missing courses.

## Technologies used

- JavaScript
- Node.js
- Express.js
- JSON file storage

## Project structure

```text
CodeCraftHub/
├── app.js
├── courses.json          # Created automatically if it does not exist
├── package.json
├── package-lock.json
└── README.md
```

## Installation

1. Clone the repository, or download and extract the project files.

   ```bash
   git clone <repository-url>
   cd CodeCraftHub
   ```

   If you downloaded the project instead, open a terminal in its directory.

2. Install the project dependencies:

   ```bash
   npm install
   ```

## Start the application

Run the server with:

```bash
npm start
```

The application listens on port **5000**. Open `http://localhost:5000/` in your browser to see the homepage, or use `http://localhost:5000/api/courses` to view all course records.

On startup, the application creates `courses.json` containing an empty array if the file does not already exist. Existing course data is kept.

## Course fields

When creating or updating a course, send a JSON object with all of these fields:

| Field | Requirement | Description |
| --- | --- | --- |
| `name` | Required | A non-empty course or learning goal name. |
| `description` | Required | A non-empty description. |
| `target_date` | Required | A valid calendar date formatted as `YYYY-MM-DD`. |
| `status` | Required | One of `Not Started`, `In Progress`, or `Completed`. |

The application generates `id` as a numeric ID and `created_at` as an ISO timestamp. These generated fields are included in course responses; they are not required in the request body.

Example request body:

```json
{
  "name": "JavaScript Programming",
  "description": "Learn JavaScript fundamentals and build web applications.",
  "target_date": "2027-06-30",
  "status": "Not Started"
}
```

Example response after creating a course (the ID and timestamp are generated):

```json
{
  "id": 1,
  "name": "JavaScript Programming",
  "description": "Learn JavaScript fundamentals and build web applications.",
  "target_date": "2027-06-30",
  "status": "Not Started",
  "created_at": "2026-11-29T10:00:00.000Z"
}
```

## API endpoints

All endpoints use the `/api/courses` path. Send JSON request bodies with the `Content-Type: application/json` header for `POST` and `PUT`.

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/courses` | Create a course. Returns the new course with HTTP `201`. |
| `GET` | `/api/courses` | Return all courses as a JSON array. |
| `GET` | `/api/courses/:id` | Return one course by its numeric ID. |
| `PUT` | `/api/courses/:id` | Replace a course's name, description, target date, and status. All four fields are required. |
| `DELETE` | `/api/courses/:id` | Delete a course. |

### Create a course

```bash
curl -X POST http://localhost:5000/api/courses \
  -H "Content-Type: application/json" \
  -d '{
    "name": "JavaScript Programming",
    "description": "Learn JavaScript fundamentals and build web applications.",
    "target_date": "2027-06-30",
    "status": "Not Started"
  }'
```

### Retrieve all courses

```bash
curl http://localhost:5000/api/courses
```

Example response:

```json
[
  {
    "id": 1,
    "name": "JavaScript Programming",
    "description": "Learn JavaScript fundamentals and build web applications.",
    "target_date": "2027-06-30",
    "status": "Not Started",
    "created_at": "2026-11-29T10:00:00.000Z"
  }
]
```

### Retrieve one course

Replace `1` with the ID returned when you create a course:

```bash
curl http://localhost:5000/api/courses/1
```

The response is a single course object with the fields shown in the example above.

### Update a course

`PUT` replaces all four editable fields, so include the name, description, target date, and status:

```bash
curl -X PUT http://localhost:5000/api/courses/1 \
  -H "Content-Type: application/json" \
  -d '{
    "name": "JavaScript Programming",
    "description": "Learn JavaScript fundamentals and build web applications.",
    "target_date": "2027-06-30",
    "status": "In Progress"
  }'
```

The response contains the updated course. Its `id` and `created_at` are preserved.

### Delete a course

Replace `1` with the ID of the course you want to delete:

```bash
curl -X DELETE http://localhost:5000/api/courses/1
```

Example response:

```json
{
  "message": "Course deleted successfully."
}
```

## Errors and troubleshooting

Errors are returned as JSON, for example:

```json
{
  "error": "Course not found."
}
```

- **Cannot connect to the server:** Make sure dependencies are installed and run `npm start` from the project directory. The server uses port `5000`; if that port is already in use, stop the other process using it before starting this application.
- **HTTP 400:** Check that the request body is valid JSON and includes non-empty `name` and `description`, a real `target_date` in `YYYY-MM-DD` format, and one of the allowed statuses.
- **HTTP 404:** Check that the URL and HTTP method match an endpoint above, and that the requested course ID exists.
- **HTTP 500 or a file error in the terminal:** Check that `courses.json` is valid JSON containing an array and that the application has permission to read and write the project directory.
