# Origin Access Control for secure S3 access
    resource "aws_cloudfront_origin_access_control" "website" {
      name                              = "${var.domain_name}-oac"
      description                       = "OAC for ${var.domain_name}"
      origin_access_control_origin_type = "s3"
      signing_behavior                  = "always"
      signing_protocol                  = "sigv4"
    }
   # CloudFront Function to rewrite subdirectory requests to index.html
   resource "aws_cloudfront_function" "rewrite_index" {
     name    = "${replace(var.domain_name, ".", "-")}-rewrite-index"
     runtime = "cloudfront-js-2.0"
     comment = "Redirect extensionless directory URLs to trailing slash and append index.html"
     publish = true
     code    = <<-EOT
       function handler(event) {
         var request = event.request;
         var uri = request.uri;
         // If the URI ends with a slash, append index.html
         if (uri.endsWith('/')) {
           request.uri += 'index.html';
           return request;
         }
         // If the last path segment has no file extension, redirect to the trailing-slash URL
         // so relative links (CSS, JS, images, videos) resolve against the directory.
         var lastSlash = uri.lastIndexOf('/');
         var lastSegment = uri.slice(lastSlash + 1);
         if (lastSegment && !lastSegment.includes('.')) {
           var qs = '';
           if (request.querystring) {
             var pairs = [];
             for (var key in request.querystring) {
               var entry = request.querystring[key];
               if (entry.multiValue) {
                 for (var i = 0; i < entry.multiValue.length; i++) {
                   var mv = entry.multiValue[i].value;
                   pairs.push(mv ? key + '=' + mv : key);
                 }
               } else {
                 pairs.push(entry.value ? key + '=' + entry.value : key);
               }
             }
             if (pairs.length > 0) {
               qs = '?' + pairs.join('&');
             }
           }
           return {
             statusCode: 301,
             statusDescription: 'Moved Permanently',
             headers: {
               location: { value: uri + '/' + qs },
             },
           };
         }
         return request;
       }
     EOT
   }


    resource "aws_cloudfront_distribution" "website" {
      enabled             = true
      is_ipv6_enabled     = true
      default_root_object = "index.html"
      aliases             = [var.domain_name]
      comment             = "Distribution for ${var.domain_name}"
      price_class         = "PriceClass_100"

      origin {
        domain_name              = aws_s3_bucket.website.bucket_regional_domain_name
        origin_id                = "s3-${aws_s3_bucket.website.id}"
        origin_access_control_id = aws_cloudfront_origin_access_control.website.id
      }

      default_cache_behavior {
        allowed_methods        = ["GET", "HEAD", "OPTIONS"]
        cached_methods         = ["GET", "HEAD"]
        target_origin_id       = "s3-${aws_s3_bucket.website.id}"
        viewer_protocol_policy = "redirect-to-https"
        compress               = true
    response_headers_policy_id = aws_cloudfront_response_headers_policy.security_headers.id
       function_association {
         event_type   = "viewer-request"
         function_arn = aws_cloudfront_function.rewrite_index.arn
       }


        forwarded_values {
          query_string = false
          cookies {
            forward = "none"
          }
        }

        min_ttl     = 0
        default_ttl = 3600
        max_ttl     = 86400
      }

      custom_error_response {
        error_code            = 404
        response_code         = 404
        response_page_path    = "/error.html"
        error_caching_min_ttl = 300
      }
     custom_error_response {
       error_code            = 403
       response_code         = 404
       response_page_path    = "/error.html"
       error_caching_min_ttl = 300
     }


      restrictions {
        geo_restriction {
          restriction_type = "none"
        }
      }

      viewer_certificate {
        acm_certificate_arn      = aws_acm_certificate_validation.website.certificate_arn
        ssl_support_method       = "sni-only"
        minimum_protocol_version = "TLSv1.2_2021"
      }
    }