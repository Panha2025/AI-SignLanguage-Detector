const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 3000;
const DATA_FILE = path.join(__dirname, "data.json");
const COLLECTIONS = {
  feedback: "feedback",
  scans: "scanHistory",
  premium: "premiumRequests"
};

function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    return {
      feedback: [],
      scanHistory: [],
      premiumRequests: []
    };
  }

  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json"
  });
  res.end(JSON.stringify(data));
}

function sendCsv(res, filename, rows, columns) {
  const header = columns.map(column => csvCell(column.label)).join(",");
  const body = rows.map(row =>
    columns.map(column => csvCell(row[column.key] || "")).join(",")
  );
  const csv = [header, ...body].join("\n");

  res.writeHead(200, {
    "Content-Type": "text/csv",
    "Content-Disposition": `attachment; filename="${filename}"`
  });
  res.end(csv);
}

function csvCell(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function deleteCollectionItem(type, index) {
  const collectionName = COLLECTIONS[type];
  const itemIndex = Number(index);

  if (!collectionName || !Number.isInteger(itemIndex) || itemIndex < 0) {
    return false;
  }

  const data = readData();
  const collection = data[collectionName];

  if (!Array.isArray(collection) || itemIndex >= collection.length) {
    return false;
  }

  collection.splice(itemIndex, 1);
  writeData(data);
  return true;
}

function serveFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();

  const contentTypes = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "application/javascript",
    ".json": "application/json",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg"
  };

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404);
      res.end("File not found");
      return;
    }

    res.writeHead(200, {
      "Content-Type": contentTypes[ext] || "text/plain"
    });
    res.end(content);
  });
}

function readRequestBody(req, callback) {
  let body = "";

  req.on("data", chunk => {
    body += chunk;
  });

  req.on("end", () => {
    callback(JSON.parse(body || "{}"));
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === "POST" && req.url === "/api/feedback") {
    readRequestBody(req, feedback => {
      const data = readData();

      data.feedback.push({
        ...feedback,
        createdAt: new Date().toISOString()
      });

      writeData(data);
      sendJson(res, 200, { success: true });
    });

    return;
  }

  if (req.method === "POST" && req.url === "/api/scan") {
    readRequestBody(req, scan => {
      const data = readData();

      data.scanHistory.push({
        ...scan,
        createdAt: new Date().toISOString()
      });

      writeData(data);
      sendJson(res, 200, { success: true });
    });

    return;
  }

  if (req.method === "POST" && req.url === "/api/premium") {
    readRequestBody(req, premium => {
      const data = readData();

      data.premiumRequests.push({
        ...premium,
        createdAt: new Date().toISOString()
      });

      writeData(data);
      sendJson(res, 200, { success: true });
    });

    return;
  }

  if (req.method === "GET" && req.url === "/api/admin") {
    sendJson(res, 200, readData());
    return;
  }

  if (req.method === "DELETE" && url.pathname.startsWith("/api/admin/delete/")) {
    const [, , , , type, index] = url.pathname.split("/");
    const deleted = deleteCollectionItem(type, index);

    if (!deleted) {
      sendJson(res, 400, { success: false, message: "Item could not be deleted." });
      return;
    }

    sendJson(res, 200, { success: true });
    return;
  }

  if (req.method === "GET" && url.pathname.startsWith("/api/export/")) {
    const type = url.pathname.split("/").pop();
    const data = readData();

    if (type === "feedback") {
      sendCsv(res, "feedback.csv", data.feedback || [], [
        { key: "name", label: "Name" },
        { key: "email", label: "Email" },
        { key: "message", label: "Message" },
        { key: "createdAt", label: "Created At" }
      ]);
      return;
    }

    if (type === "scans") {
      sendCsv(res, "scan-history.csv", data.scanHistory || [], [
        { key: "result", label: "Result" },
        { key: "source", label: "Source" },
        { key: "createdAt", label: "Created At" }
      ]);
      return;
    }

    if (type === "premium") {
      sendCsv(res, "premium-requests.csv", data.premiumRequests || [], [
        { key: "plan", label: "Plan" },
        { key: "email", label: "Email" },
        { key: "createdAt", label: "Created At" }
      ]);
      return;
    }

    sendJson(res, 404, { success: false, message: "Export not found." });
    return;
  }

  let requestedPath = req.url === "/" ? "index.html" : req.url.slice(1);
  if (requestedPath.endsWith("/")) {
    requestedPath += "index.html";
  }
  const filePath = path.join(__dirname, requestedPath);

  serveFile(res, filePath);
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
