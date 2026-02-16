import assert from 'assert';
import { getFilesByExtension } from '../src/analyzer.js';
import { formatTable, formatJson, formatMarkdown } from '../src/formatters.js';

// Mock data for testing
const mockDebtResults = {
  scannedPath: '/test/project',
  timestamp: new Date().toISOString(),
  categories: [
    {
      category: 'Complexity Debt',
      description: 'Large files and deeply nested code',
      estimatedHours: 30,
      severity: 'high',
      affectedFiles: [
        { path: '/test/project/src/app.js', lines: 1200, nesting: 7, hours: 30 }
      ],
      recommendations: ['Refactor large files', 'Extract functions']
    },
    {
      category: 'Test Debt',
      description: 'Missing test coverage',
      estimatedHours: 20,
      severity: 'medium',
      affectedFiles: [
        { path: '/test/project/src/utils.js', hours: 4 },
        { path: '/test/project/src/helpers.js', hours: 4 }
      ],
      recommendations: ['Write unit tests']
    }
  ],
  totalDebtHours: 50,
  severitySummary: {
    critical: 0,
    high: 1,
    medium: 1,
    low: 0
  }
};

const mockHotspots = {
  scannedPath: '/test/project',
  timestamp: new Date().toISOString(),
  hotspots: [
    {
      path: '/test/project/src/app.js',
      totalHours: 44,
      categories: ['Complexity Debt', 'Test Debt'],
      severity: 'high'
    },
    {
      path: '/test/project/src/utils.js',
      totalHours: 6,
      categories: ['Test Debt'],
      severity: 'medium'
    }
  ],
  totalDebtHours: 50
};

// Test suite
console.log('Running analyzer tests...\n');

// Test 1: Format Table - Categories
try {
  const tableOutput = formatTable(mockDebtResults);
  assert(tableOutput.includes('Technical Debt Analysis'), 'Table should contain title');
  assert(tableOutput.includes('Complexity Debt'), 'Table should list Complexity Debt');
  assert(tableOutput.includes('Test Debt'), 'Table should list Test Debt');
  assert(tableOutput.includes('50'), 'Table should show total hours');
  console.log('✓ Test 1: formatTable (categories) - PASSED');
} catch (e) {
  console.log('✗ Test 1: formatTable (categories) - FAILED:', e.message);
}

// Test 2: Format Table - Hotspots
try {
  const tableOutput = formatTable(mockHotspots);
  assert(tableOutput.includes('Technical Debt Hotspots'), 'Hotspots table should have correct title');
  assert(tableOutput.includes('app.js'), 'Should list app.js');
  assert(tableOutput.includes('44'), 'Should show debt hours');
  console.log('✓ Test 2: formatTable (hotspots) - PASSED');
} catch (e) {
  console.log('✗ Test 2: formatTable (hotspots) - FAILED:', e.message);
}

// Test 3: Format JSON
try {
  const jsonOutput = formatJson(mockDebtResults);
  const parsed = JSON.parse(jsonOutput);
  assert(parsed.totalDebtHours === 50, 'JSON should parse correctly');
  assert(parsed.categories.length === 2, 'JSON should contain 2 categories');
  console.log('✓ Test 3: formatJson - PASSED');
} catch (e) {
  console.log('✗ Test 3: formatJson - FAILED:', e.message);
}

// Test 4: Format Markdown - Categories
try {
  const mdOutput = formatMarkdown(mockDebtResults);
  assert(mdOutput.includes('# Technical Debt Analysis Report'), 'MD should have title');
  assert(mdOutput.includes('## Debt Categories'), 'MD should have categories section');
  assert(mdOutput.includes('Complexity Debt'), 'MD should list categories');
  assert(mdOutput.includes('Recommendations'), 'MD should include recommendations');
  console.log('✓ Test 4: formatMarkdown (categories) - PASSED');
} catch (e) {
  console.log('✗ Test 4: formatMarkdown (categories) - FAILED:', e.message);
}

// Test 5: Format Markdown - Hotspots
try {
  const mdOutput = formatMarkdown(mockHotspots);
  assert(mdOutput.includes('# Technical Debt Hotspots'), 'MD hotspots should have title');
  assert(mdOutput.includes('| File'), 'MD should have table');
  console.log('✓ Test 5: formatMarkdown (hotspots) - PASSED');
} catch (e) {
  console.log('✗ Test 5: formatMarkdown (hotspots) - FAILED:', e.message);
}

// Test 6: Severity Summary
try {
  const tableOutput = formatTable(mockDebtResults);
  assert(tableOutput.includes('Critical: 0'), 'Should show critical count');
  assert(tableOutput.includes('High:     1'), 'Should show high count');
  assert(tableOutput.includes('Medium:   1'), 'Should show medium count');
  console.log('✓ Test 6: Severity summary - PASSED');
} catch (e) {
  console.log('✗ Test 6: Severity summary - FAILED:', e.message);
}

// Test 7: Recommendations in output
try {
  const tableOutput = formatTable(mockDebtResults);
  assert(tableOutput.includes('Refactor'), 'Should show recommendations');
  console.log('✓ Test 7: Recommendations display - PASSED');
} catch (e) {
  console.log('✗ Test 7: Recommendations display - FAILED:', e.message);
}

console.log('\nAll tests completed!');
