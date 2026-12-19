# Security headers and CSP for math.cognotik.com (3D research pinboard + interactive math labs, MathJax/KaTeX/WASM)
resource "aws_cloudfront_response_headers_policy" "security_headers" {
  name    = "${replace(var.domain_name, ".", "-")}-security-headers"
  comment = "Security headers and CSP for math.cognotik.com (3D research pinboard + interactive math labs, MathJax/KaTeX/WASM)"

  security_headers_config {
    content_security_policy {
      content_security_policy = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: https://*.cognotik.com https://cdn.jsdelivr.net https://unpkg.com https://esm.sh; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net; img-src 'self' data: blob: https://*.cognotik.com; media-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob: data: https://*.cognotik.com https://cdn.jsdelivr.net https://unpkg.com https://esm.sh; frame-src 'self' blob: https://*.cognotik.com; object-src 'none'; base-uri 'self'; frame-ancestors 'self'"
      override                = true
    }

    strict_transport_security {
      access_control_max_age_sec = 31536000
      include_subdomains         = true
      override                   = true
    }

    content_type_options {
      override = true
    }

    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin"
      override        = true
    }
  }

  custom_headers_config {
    items {
      header   = "Permissions-Policy"
      value    = "camera=(), microphone=(), geolocation=()"
      override = true
    }
  }
}
