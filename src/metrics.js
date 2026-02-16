import fs from 'fs';
import path from 'path';
import { simpleGit } from 'simple-git';
import { getFilesByExtension } from './analyzer.js';
import crypto from 'crypto';

const HOURS_PER_COMPLEX_FILE = 10;
const HOURS_PER_DUPLICATE_BLOCK = 3;
const HOURS_PER_UNTESTED_FILE = 4;
const HOURS_PER_UNDOC_ITEM = 0.5;
const HOURS_PER_STALE_FILE = 6;
const BASE_DEPENDENCY_DEBT = 5;
const STALE_THRESHOLD_MONTHS = 12;

export async function getComplexityDebt(dirPath) {
  const jsFiles = getFilesByExtension(dirPath, '.js');
  const complexFiles = [];

  for (const filePath of jsFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n').length;
    const nesting = calculateMaxNesting(content);

    if (lines > 500 || nesting > 5) {
      complexFiles.push({
        path: filePath,
        lines,
        nesting,
        hours: Math.ceil(lines / 100) * 5 // Refined formula
      });
    }
  }

  const estimatedHours = complexFiles.length * HOURS_PER_COMPLEX_FILE;
  const severity = estimatedHours > 50 ? 'critical' : estimatedHours > 20 ? 'high' : 'medium';

  return {
    category: 'Complexity Debt',
    description: 'Large files and deeply nested code structures',
    estimatedHours,
    severity,
    affectedFiles: complexFiles,
    recommendations: [
      'Refactor large files into smaller, focused modules',
      'Extract deeply nested logic into separate functions',
      'Apply design patterns to reduce cognitive complexity',
      'Consider breaking files larger than 500 LOC into multiple files'
    ]
  };
}

export async function getDuplicationDebt(dirPath) {
  const jsFiles = getFilesByExtension(dirPath, '.js');
  const blocks = [];
  const hashes = new Map();

  for (const filePath of jsFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const fileBlocks = extractCodeBlocks(content, filePath);

    for (const block of fileBlocks) {
      const hash = hashBlock(block.code);
      if (!hashes.has(hash)) {
        hashes.set(hash, []);
      }
      hashes.get(hash).push(block);
    }
  }

  // Find duplicates
  const duplicates = [];
  for (const [hash, blockList] of hashes) {
    if (blockList.length > 1) {
      duplicates.push({
        hash,
        count: blockList.length,
        files: [...new Set(blockList.map(b => b.file))],
        hours: blockList.length * HOURS_PER_DUPLICATE_BLOCK
      });
    }
  }

  const estimatedHours = duplicates.reduce((sum, d) => sum + d.hours, 0);
  const severity = estimatedHours > 40 ? 'critical' : estimatedHours > 15 ? 'high' : 'medium';

  return {
    category: 'Duplication Debt',
    description: 'Repeated code blocks across the codebase',
    estimatedHours,
    severity,
    affectedFiles: duplicates.map(d => ({
      path: d.files[0],
      hours: d.hours,
      duplicateCount: d.count
    })),
    recommendations: [
      'Extract common code into shared utilities or modules',
      'Use inheritance or composition for shared behavior',
      'Consider creating helper functions for frequently repeated patterns',
      'Implement DRY (Don\'t Repeat Yourself) principle'
    ]
  };
}

export async function getTestDebt(dirPath) {
  const jsFiles = getFilesByExtension(dirPath, '.js').filter(
    f => !f.includes('.test.') && !f.includes('.spec.') && !f.includes('node_modules')
  );

  const testedFiles = new Set();
  const testFiles = getFilesByExtension(dirPath, '.js').filter(
    f => f.includes('.test.') || f.includes('.spec.')
  );

  for (const testFile of testFiles) {
    const content = fs.readFileSync(testFile, 'utf8');
    for (const srcFile of jsFiles) {
      const filename = path.basename(srcFile, '.js');
      if (content.includes(filename) || testFile.includes(filename)) {
        testedFiles.add(srcFile);
      }
    }
  }

  const untertestedFiles = jsFiles
    .filter(f => !testedFiles.has(f))
    .map(f => ({ path: f, hours: HOURS_PER_UNTESTED_FILE }));

  const estimatedHours = untertestedFiles.length * HOURS_PER_UNTESTED_FILE;
  const severity = estimatedHours > 60 ? 'critical' : estimatedHours > 25 ? 'high' : 'medium';

  return {
    category: 'Test Debt',
    description: 'Source files without corresponding test coverage',
    estimatedHours,
    severity,
    affectedFiles: untertestedFiles,
    recommendations: [
      'Write unit tests for critical functions',
      'Aim for at least 70% code coverage',
      'Implement integration tests for complex workflows',
      'Add tests for edge cases and error handling'
    ]
  };
}

export async function getDocumentationDebt(dirPath) {
  const jsFiles = getFilesByExtension(dirPath, '.js');
  const undocumentedItems = [];
  const regex = /(?:function|class|const|let)\s+(\w+)/g;
  const docRegex = /\/\*\*[\s\S]*?\*\/|\/\//;

  for (const filePath of jsFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');
    let matches;

    while ((matches = regex.exec(content)) !== null) {
      const itemName = matches[1];
      const itemIndex = content.lastIndexOf(matches[0], matches.index);
      const beforeItem = content.substring(Math.max(0, itemIndex - 200), itemIndex);

      if (!docRegex.test(beforeItem)) {
        undocumentedItems.push({
          path: filePath,
          name: itemName,
          hours: HOURS_PER_UNDOC_ITEM
        });
      }
    }
  }

  const estimatedHours = undocumentedItems.length * HOURS_PER_UNDOC_ITEM;
  const severity = estimatedHours > 30 ? 'high' : estimatedHours > 10 ? 'medium' : 'low';

  return {
    category: 'Documentation Debt',
    description: 'Missing JSDoc comments and inline documentation',
    estimatedHours,
    severity,
    affectedFiles: undocumentedItems.slice(0, 50), // Limit display
    recommendations: [
      'Add JSDoc comments to all public functions and classes',
      'Document function parameters and return types',
      'Create README files for complex modules',
      'Add inline comments for non-obvious logic'
    ]
  };
}

export async function getStaleCodeDebt(dirPath) {
  try {
    const git = simpleGit(dirPath);
    const isRepo = await git.checkIsRepo();

    if (!isRepo) {
      return {
        category: 'Stale Code Debt',
        description: 'Files unchanged for extended periods',
        estimatedHours: 0,
        severity: 'low',
        affectedFiles: [],
        recommendations: ['Initialize a git repository to track stale code']
      };
    }

    const jsFiles = getFilesByExtension(dirPath, '.js');
    const staleFiles = [];
    const now = Date.now();
    const staleThreshold = STALE_THRESHOLD_MONTHS * 30 * 24 * 60 * 60 * 1000;

    for (const filePath of jsFiles) {
      try {
        const log = await git.log([filePath]);
        if (log.latest) {
          const lastModified = new Date(log.latest.date).getTime();
          const age = now - lastModified;

          if (age > staleThreshold) {
            staleFiles.push({
              path: filePath,
              lastModified: log.latest.date,
              ageMonths: Math.round(age / (30 * 24 * 60 * 60 * 1000)),
              hours: HOURS_PER_STALE_FILE
            });
          }
        }
      } catch (e) {
        // Skip files with git issues
      }
    }

    const estimatedHours = staleFiles.length * HOURS_PER_STALE_FILE;
    const severity = estimatedHours > 50 ? 'critical' : estimatedHours > 20 ? 'high' : 'medium';

    return {
      category: 'Stale Code Debt',
      description: 'Files untouched for 12+ months',
      estimatedHours,
      severity,
      affectedFiles: staleFiles,
      recommendations: [
        'Review stale code for removal or refactoring',
        'Update dependencies in untouched files',
        'Modernize code patterns to current standards',
        'Remove dead code and unused files'
      ]
    };
  } catch (error) {
    return {
      category: 'Stale Code Debt',
      description: 'Files untouched for 12+ months',
      estimatedHours: 0,
      severity: 'low',
      affectedFiles: [],
      recommendations: ['Initialize a git repository to track stale code']
    };
  }
}

export async function getDependencyDebt(dirPath) {
  let estimatedHours = BASE_DEPENDENCY_DEBT;
  const issues = [];

  // Check package.json freshness
  const packageJsonPath = path.join(dirPath, 'package.json');
  const lockFilePath = path.join(dirPath, 'package-lock.json');

  if (fs.existsSync(packageJsonPath)) {
    const stat = fs.statSync(packageJsonPath);
    const ageMs = Date.now() - stat.mtimeMs;
    const ageMonths = ageMs / (30 * 24 * 60 * 60 * 1000);

    if (ageMonths > 12) {
      estimatedHours += 8;
      issues.push({ path: packageJsonPath, issue: `Last updated ${Math.round(ageMonths)} months ago` });
    } else if (ageMonths > 6) {
      estimatedHours += 4;
      issues.push({ path: packageJsonPath, issue: `Last updated ${Math.round(ageMonths)} months ago` });
    }
  }

  if (fs.existsSync(lockFilePath)) {
    const stat = fs.statSync(lockFilePath);
    const ageMs = Date.now() - stat.mtimeMs;
    const ageMonths = ageMs / (30 * 24 * 60 * 60 * 1000);

    if (ageMonths > 12) {
      issues.push({ path: lockFilePath, issue: 'Lock file is outdated' });
    }
  }

  const severity = estimatedHours > 15 ? 'high' : estimatedHours > 8 ? 'medium' : 'low';

  return {
    category: 'Dependency Debt',
    description: 'Outdated or unmaintained dependencies',
    estimatedHours,
    severity,
    affectedFiles: issues,
    recommendations: [
      'Run npm audit to identify vulnerabilities',
      'Update dependencies to latest stable versions',
      'Review and pin major dependency versions',
      'Implement automated dependency update checks'
    ]
  };
}

// Helper functions

function calculateMaxNesting(code) {
  let maxNesting = 0;
  let currentNesting = 0;

  for (const char of code) {
    if (char === '{' || char === '[' || char === '(') {
      currentNesting++;
      maxNesting = Math.max(maxNesting, currentNesting);
    } else if (char === '}' || char === ']' || char === ')') {
      currentNesting--;
    }
  }

  return maxNesting;
}

function extractCodeBlocks(code, filePath) {
  const blocks = [];
  const lines = code.split('\n');

  for (let i = 0; i < lines.length; i += 5) {
    const block = lines.slice(i, Math.min(i + 10, lines.length)).join('\n');
    if (block.trim().length > 20) {
      blocks.push({ code: block, file: filePath, line: i });
    }
  }

  return blocks;
}

function hashBlock(code) {
  return crypto.createHash('md5').update(code).digest('hex');
}
