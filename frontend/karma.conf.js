// Used by "ng test". ChromeCI also runs inside containers, where the browser sandbox is not available.
module.exports = config => config.set({
  frameworks: ['jasmine', '@angular-devkit/build-angular'],
  plugins: [require('karma-jasmine'), require('karma-chrome-launcher'), require('karma-jasmine-html-reporter'), require('@angular-devkit/build-angular/plugins/karma')],
  client: { jasmine: { random: true } },
  reporters: ['progress', 'kjhtml'],
  browsers: ['Chrome'],
  customLaunchers: { ChromeCI: { base: 'ChromeHeadless', flags: ['--no-sandbox'] } },
  restartOnFileChange: true
});
