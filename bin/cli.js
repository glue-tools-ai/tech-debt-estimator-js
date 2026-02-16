#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { analyzeDebt, detectHotspots } from '../src/analyzer.js';
import { formatTable, formatJson, formatMarkdown } from '../src/formatters.js';

const program = new Command();

program
  .name('tech-debt')
  .description('Quantify technical debt in developer-hours')
  .version('1.0.0');

program
  .command('scan [path]')
  .description('Full debt scan of a directory')
  .option('--format <type>', 'Output format: json, table, markdown', 'table')
  .option('--output <file>', 'Save output to file')
  .action(async (path = '.', options) => {
    const spinner = ora('Scanning for technical debt...').start();
    try {
      const results = await analyzeDebt(path);
      spinner.succeed('Scan complete');

      let output = '';
      if (options.format === 'json') {
        output = formatJson(results);
      } else if (options.format === 'markdown') {
        output = formatMarkdown(results);
      } else {
        output = formatTable(results);
      }

      console.log(output);

      if (options.output) {
        const fs = await import('fs');
        fs.writeFileSync(options.output, output);
        console.log(chalk.green(`\nOutput saved to ${options.output}`));
      }
    } catch (error) {
      spinner.fail(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('hotspots [path]')
  .description('Show worst technical debt hotspots')
  .option('--top <number>', 'Number of hotspots to show', '10')
  .option('--format <type>', 'Output format: json, table, markdown', 'table')
  .option('--output <file>', 'Save output to file')
  .action(async (path = '.', options) => {
    const spinner = ora('Detecting hotspots...').start();
    try {
      const results = await analyzeDebt(path);
      const hotspots = detectHotspots(results, parseInt(options.top));
      spinner.succeed('Hotspot analysis complete');

      let output = '';
      if (options.format === 'json') {
        output = formatJson(hotspots);
      } else if (options.format === 'markdown') {
        output = formatMarkdown(hotspots);
      } else {
        output = formatTable(hotspots);
      }

      console.log(output);

      if (options.output) {
        const fs = await import('fs');
        fs.writeFileSync(options.output, output);
        console.log(chalk.green(`\nOutput saved to ${options.output}`));
      }
    } catch (error) {
      spinner.fail(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

program.parse();
