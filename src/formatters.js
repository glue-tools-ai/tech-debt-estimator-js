import chalk from 'chalk';

const severityColors = {
  critical: chalk.red,
  high: chalk.hex('#FFA500'),
  medium: chalk.yellow,
  low: chalk.green
};

export function formatTable(data) {
  let output = '';

  // Handle hotspots format
  if (data.hotspots) {
    output += `\n${chalk.bold.cyan('Technical Debt Hotspots')}\n`;
    output += chalk.gray(`Scanned: ${data.scannedPath}\n`);
    output += chalk.gray(`Timestamp: ${data.timestamp}\n\n`);

    output += `${chalk.bold('Total Debt Hours')}: ${severityColor(getTotalSeverity(data), data.totalDebtHours.toFixed(1))} hrs\n\n`;

    if (data.hotspots.length === 0) {
      output += chalk.green('No significant hotspots detected!\n');
      return output;
    }

    output += chalk.bold(`${'File'.padEnd(60)} | ${'Hours'.padEnd(8)} | ${'Severity'.padEnd(10)} | Categories\n`);
    output += chalk.gray('-'.repeat(110)) + '\n';

    for (const hotspot of data.hotspots) {
      const filePath = hotspot.path.length > 58 ? '...' + hotspot.path.slice(-55) : hotspot.path.padEnd(60);
      const hours = hotspot.totalHours.toFixed(1).padEnd(8);
      const severity = hotspot.severity.padEnd(10);
      const categories = hotspot.categories.join(', ');

      output += `${filePath} | ${hours} | ${severityColors[hotspot.severity](severity)} | ${categories}\n`;
    }

    return output;
  }

  // Handle categories format
  output += `\n${chalk.bold.cyan('Technical Debt Analysis')}\n`;
  output += chalk.gray(`Scanned: ${data.scannedPath}\n`);
  output += chalk.gray(`Timestamp: ${data.timestamp}\n\n`);

  // Summary
  output += chalk.bold('Severity Summary\n');
  output += chalk.red(`  Critical: ${data.severitySummary.critical} items\n`);
  output += chalk.hex('#FFA500')(`  High:     ${data.severitySummary.high} items\n`);
  output += chalk.yellow(`  Medium:   ${data.severitySummary.medium} items\n`);
  output += chalk.green(`  Low:      ${data.severitySummary.low} items\n`);
  output += chalk.bold(`\n  Total Debt Hours: ${severityColor(getTotalSeverity(data), data.totalDebtHours.toFixed(1))} hrs\n\n`);

  // Categories
  for (const category of data.categories) {
    output += formatCategory(category);
  }

  return output;
}

export function formatJson(data) {
  return JSON.stringify(data, null, 2);
}

export function formatMarkdown(data) {
  let output = '';

  // Handle hotspots format
  if (data.hotspots) {
    output += `# Technical Debt Hotspots\n\n`;
    output += `- **Scanned Path**: ${data.scannedPath}\n`;
    output += `- **Timestamp**: ${data.timestamp}\n`;
    output += `- **Total Debt Hours**: ${data.totalDebtHours.toFixed(1)}\n\n`;

    if (data.hotspots.length === 0) {
      output += '✅ No significant hotspots detected!\n';
      return output;
    }

    output += '## Hotspots by Debt Hours\n\n';
    output += '| File | Hours | Severity | Categories |\n';
    output += '|------|-------|----------|------------|\n';

    for (const hotspot of data.hotspots) {
      output += `| ${hotspot.path} | ${hotspot.totalHours.toFixed(1)} | ${hotspot.severity} | ${hotspot.categories.join(', ')} |\n`;
    }

    return output;
  }

  // Handle categories format
  output += `# Technical Debt Analysis Report\n\n`;
  output += `- **Scanned Path**: ${data.scannedPath}\n`;
  output += `- **Timestamp**: ${data.timestamp}\n\n`;

  // Summary
  output += `## Severity Summary\n\n`;
  output += `- **Critical**: ${data.severitySummary.critical} items\n`;
  output += `- **High**: ${data.severitySummary.high} items\n`;
  output += `- **Medium**: ${data.severitySummary.medium} items\n`;
  output += `- **Low**: ${data.severitySummary.low} items\n`;
  output += `- **Total Debt Hours**: ${data.totalDebtHours.toFixed(1)}\n\n`;

  // Categories
  output += `## Debt Categories\n\n`;
  for (const category of data.categories) {
    output += `### ${category.category}\n\n`;
    output += `**Description**: ${category.description}\n\n`;
    output += `**Estimated Hours**: ${category.estimatedHours.toFixed(1)} hrs (${category.severity})\n\n`;

    if (category.affectedFiles && category.affectedFiles.length > 0) {
      output += `**Affected Files** (top 20):\n`;
      for (const file of category.affectedFiles.slice(0, 20)) {
        output += `- ${file.path}`;
        if (file.hours) output += ` (${file.hours.toFixed(1)} hrs)`;
        if (file.duplicateCount) output += ` - ${file.duplicateCount} duplicates`;
        output += '\n';
      }
      output += '\n';
    }

    if (category.recommendations && category.recommendations.length > 0) {
      output += `**Recommendations**:\n`;
      for (const rec of category.recommendations) {
        output += `- ${rec}\n`;
      }
      output += '\n';
    }
  }

  return output;
}

// Helper functions

function formatCategory(category) {
  let output = '';

  output += `${severityColors[category.severity](chalk.bold(`${category.category}`))}`;
  output += ` - ${category.estimatedHours.toFixed(1)} hrs\n`;
  output += `${chalk.gray(category.description)}\n`;

  if (category.affectedFiles && category.affectedFiles.length > 0) {
    output += `${chalk.gray('Affected files:')} ${category.affectedFiles.length}\n`;
    for (const file of category.affectedFiles.slice(0, 5)) {
      let fileStr = `  - ${file.path}`;
      if (file.hours) {
        fileStr += ` (${file.hours.toFixed(1)} hrs)`;
      }
      output += fileStr + '\n';
    }
    if (category.affectedFiles.length > 5) {
      output += `  ... and ${category.affectedFiles.length - 5} more\n`;
    }
  }

  if (category.recommendations && category.recommendations.length > 0) {
    output += `${chalk.gray('Recommendations:')}\n`;
    for (const rec of category.recommendations.slice(0, 3)) {
      output += `  • ${rec}\n`;
    }
  }

  output += '\n';
  return output;
}

function getTotalSeverity(data) {
  if (data.severitySummary.critical > 0) return 'critical';
  if (data.severitySummary.high > 0) return 'high';
  if (data.severitySummary.medium > 0) return 'medium';
  return 'low';
}

function severityColor(severity, text) {
  return severityColors[severity](text);
}
