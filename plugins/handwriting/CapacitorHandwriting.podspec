Pod::Spec.new do |s|
  s.name = 'CapacitorHandwriting'
  s.version = '1.0.0'
  s.summary = 'On-device handwriting recognition with Apple Vision'
  s.license = 'MIT'
  s.homepage = 'https://capacitorjs.com'
  s.author = 'inkpad'
  s.source = { :git => 'https://example.invalid/none.git', :tag => '1.0.0' }
  s.source_files = 'ios/Sources/**/*.swift'
  s.ios.deployment_target = '16.0'
  s.dependency 'Capacitor'
  s.swift_version = '5.1'
end
