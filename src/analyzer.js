import fs from 'fs';
import path from 'path';
import { simpleGit } from 'simple-git';
import {
  getComplexityDebt,
  getDuplicationDebt,
  getTestDebt,
  getDocumentationDebt,
  getStaleCodeDebt,
  getDependencyDebt
} from './metrics.js';

const DEFAULT_IGNORES = [
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.next',
  '.nuxt',
  'venv',
  '__pycache__',
  '.env',
  '.env.local'
];

export async function analyzeDebt(targetPath = '.') {
  const fullPath = path.resolve(targetPath);

  if (!fs.existsSync(fullPath)) {
    throw new Error(`Path does not exist: ${fullPath}`);
  }

  const stats = fs.statSync(fullPath);
  if (!stats.isDirectory()) {
    throw new Error(`Path is not a directory: ${fullPath}`);
  }

  const results = [];

  // Complexity Debt
  try {
    const complexity = await getComplexityDebt(fullPath);
    results.push(complexity);
  } catch (e) {
    console.warn(`Warning: Complexity analysis failed: ${e.message}`);
  }

  // Duplication Debt
  try {
    const duplication = await getDuplicationDebt(fullPath);
    results.push(duplication);
  } catch (e) {
    console.warn(`Warning: Duplication analysis failed: ${e.message}`);
  }

  // Test Debt
  try {
    const testDebt = await getTestDebt(fullPath);
    results.push(testDebt);
  } catch (e) {
    console.warn(`Warning: Test analysis failed: ${e.message}`);
  }

  // Documentation Debt
  try {
    const documentation = await getDocumentationDebt(fullPath);
    results.push(documentation);
  } catch (e) {
    console.warn(`Warning: Documentation analysis failed: ${e.message}`);
  }

  // Stale Code Debt
  try {
    const staleCode = await getStaleCodeDebt(fullPath);
    results.push(staleCode);
  } catch (e) {
    console.warn(`Warning: Stale code analysis failed: ${e.message}`);
  }

  // Dependency Debt
  try {
    const dependency = await getDependencyDebt(fullPath);
    results.push(dependency);
  } catch (e) {
    console.warn(`Warning: Dependency analysis failed: ${e.message}`);
  }

  // Calculate totals
  const totalHours = results.reduce((sum, r) => sum + r.estimatedHours, 0);
  const criticalCount = results.filter(r => r.severity === 'critical').length;
  const highCount = results.filter(r => r.severity === 'high').length;

  return {
    scannedPath: fullPath,
    timestamp: new Date().toISOString(),
    categories: results.sort((a, b) => b.estimatedHours - a.estimatedHours),
    totalDebtHours: totalHours,
    severitySummary: {
      critical: criticalCount,
      high: highCount,
      medium: results.filter(r => r.severity === 'medium').length,
      low: results.filter(r => r.severity === 'low').length
    }
  };
}

export function detectHotspots(debtResults, topN = 10) {
  const allFiles = new Map();

  // Aggregate affected files from all categories
  for (const category of debtResults.categories) {
    for (const file of category.affectedFiles || []) {
      if (!allFiles.has(file.path)) {
        allFiles.set(file.path, {
          path: file.path,
          totalHours: 0,
          categories: [],
          severity: 'low'
        });
      }

      const entry = allFiles.get(file.path);
      entry.totalHours += file.hours || 0;
      entry.categories.push(category.category);

      // Upgrade severity if needed
      const severityRank = { critical: 4, high: 3, medium: 2, low: 1 };
      if (severityRank[category.severity] > severityRank[entry.severity]) {
        entry.severity = category.severity;
      }
    }
  }

  const sorted = Array.from(allFiles.values())
    .sort((a, b) => b.totalHours - a.totalHours)
    .slice(0, topN);

  return {
    scannedPath: debtResults.scannedPath,
    timestamp: debtResults.timestamp,
    hotspots: sorted,
    totalDebtHours: debtResults.totalDebtHours
  };
}

export function getFilesByExtension(dirPath, extension, ignore = DEFAULT_IGNORES) {
  const files = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;

    const items = fs.readdirSync(dir);
    for (const item of items) {
      const itemPath = path.join(dir, item);
      const relativePath = path.relative(dirPath, itemPath);

      // Check if should ignore
      if (ignore.some(pattern => relativePath.startsWith(pattern))) {
        continue;
      }

      const stat = fs.statSync(itemPath);
      if (stat.isDirectory()) {
        walk(itemPath);
      } else if (path.extname(item) === extension) {
        files.push(itemPath);
      }
    }
  }

  walk(dirPath);
  return files;
}
