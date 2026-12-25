# Origin Access Control for secure S3 access
    resource "aws_cloudfront_origin_access_control" "website" {
      name                              = "${var.domain_name}-oac"
      description                       = "OAC for ${var.domain_name}"
      origin_access_control_origin_type = "s3"
      signing_behavior                  = "always"
      signing_protocol                  = "sigv4"
    }
   # CloudFront Function to canonicalize legacy paths, /index.html, and trailing slashes
   resource "aws_cloudfront_function" "rewrite_index" {
     name    = "${replace(var.domain_name, ".", "-")}-rewrite-index"
     runtime = "cloudfront-js-2.0"
     comment = "Redirect legacy /companion, /experiments, /essays URLs; canonicalize trailing slashes; rewrite / to index.html"
     publish = true
     code    = <<-EOT
       function buildQueryString(qs) {
         if (!qs) return '';
         var pairs = [];
         for (var key in qs) {
           var entry = qs[key];
           if (entry.multiValue) {
             for (var i = 0; i < entry.multiValue.length; i++) {
               var mv = entry.multiValue[i].value;
               pairs.push(mv ? key + '=' + mv : key);
             }
           } else {
             pairs.push(entry.value ? key + '=' + entry.value : key);
           }
         }
         return pairs.length > 0 ? '?' + pairs.join('&') : '';
       }

       function redirect(location) {
         return {
           statusCode: 301,
           statusDescription: 'Moved Permanently',
           headers: { location: { value: location } }
         };
       }

       var DIR_SLUGS = {
         'dihedral': 'dihedral-attractors',
         'irrational_lattice': 'irrational-lattice',
         'layered_ca': 'layered-ca',
         'pentagon': 'pentagon-lattice-geometry',
         'NAM': 'nam',
         'PI_RCC': 'pi-rcc',
         'QQN-Visuals': 'qqn-visuals',
         'RCC': 'rcc',
         'TEL': 'tel'
       };
       function normSlug(s) { return DIR_SLUGS[s] || s.toLowerCase(); }

       function handler(event) {
         var request = event.request;
         var uri = request.uri;
         var qs = buildQueryString(request.querystring);

         // 1. Legacy /companion/* -> /directory/ or /<slug>/
         if (uri === '/companion' || uri === '/companion/' || uri === '/companion/index.html') {
           return redirect('/directory/' + qs);
         }
         if (uri.indexOf('/companion/') === 0) {
           var cRest = uri.slice('/companion/'.length);
           var cSlash = cRest.indexOf('/');
           var cSlug = normSlug(cSlash === -1 ? cRest : cRest.slice(0, cSlash));
           var cTail = cSlash === -1 ? '/' : cRest.slice(cSlash);
           if (cTail === '/video.html' || cTail === '/video' || cTail === '/video/') {
             return redirect('/' + cSlug + '/video/');
           }
           if (cTail.endsWith('/index.html')) cTail = cTail.slice(0, -'index.html'.length);
           return redirect('/' + cSlug + cTail + qs);
         }

         // 2. Legacy /experiments/<dir>/* -> /<slug>/demos/*, /<slug>/research/, or /<slug>/explore/*
         if (uri.indexOf('/experiments/') === 0) {
           var eRest = uri.slice('/experiments/'.length);
           var eSlash = eRest.indexOf('/');
           var eDir = eSlash === -1 ? eRest : eRest.slice(0, eSlash);
           var eTail = eSlash === -1 ? '/' : eRest.slice(eSlash);
           var eSlug = normSlug(eDir);
           if (eTail === '/demo' || eTail === '/demo/' || eTail === '/demo/index.html') {
             return redirect('/' + eSlug + '/demos/');
           }
           if (eTail.indexOf('/demo/series') === 0) {
             var dRest = eTail.slice('/demo/series'.length);
             if (!dRest || dRest === '/index.html') dRest = '/';
             else if (dRest.endsWith('/index.html')) dRest = dRest.slice(0, -'index.html'.length);
             else if (dRest.charAt(dRest.length - 1) !== '/' && dRest.slice(dRest.lastIndexOf('/') + 1).indexOf('.') === -1) dRest += '/';
             return redirect('/' + eSlug + '/demos' + dRest + qs);
           }
           if (eTail.indexOf('/demo/') === 0 && eTail.indexOf('/', '/demo/'.length) === -1) {
             return redirect('/' + eSlug + '/' + eTail.slice('/demo/'.length) + qs);
           }
           if (eTail === '/results/research-agenda/report.html') {
             return redirect('/' + eSlug + '/research/');
           }
           if (eTail.indexOf('/results/research-agenda/') === 0) {
             return redirect('/' + eSlug + '/research/' + eTail.slice('/results/research-agenda/'.length) + qs);
           }
           if (eTail.endsWith('/index.html')) eTail = eTail.slice(0, -'index.html'.length);
           return redirect('/' + eSlug + '/explore' + eTail + qs);
         }

         // 3. Legacy /essays/<DIR>/* -> /<slug>/explore/* (or /primegen/theory/)
         if (uri.indexOf('/essays/') === 0) {
           var esRest = uri.slice('/essays/'.length);
           var esSlash = esRest.indexOf('/');
           var esDir = esSlash === -1 ? esRest : esRest.slice(0, esSlash);
           var esTail = esSlash === -1 ? '/' : esRest.slice(esSlash);
           var esSlug = normSlug(esDir);
           if (esSlug === 'primegen' && esTail === '/analysis/theory_browser.html') {
             return redirect('/primegen/theory/');
           }
           if (esTail.endsWith('/index.html')) esTail = esTail.slice(0, -'index.html'.length);
           return redirect('/' + esSlug + '/explore' + esTail + qs);
         }

         // 4. Canonicalize legacy /<slug>/explore/demo/series/* and /<slug>/explore/results/research-agenda/*
         var expDemoIdx = uri.indexOf('/explore/demo/series');
         if (expDemoIdx > 1) {
           var edSlug = uri.slice(1, expDemoIdx);
           if (edSlug.indexOf('/') === -1) {
             var edRest = uri.slice(expDemoIdx + '/explore/demo/series'.length);
             if (!edRest || edRest === '/index.html') edRest = '/';
             else if (edRest.endsWith('/index.html')) edRest = edRest.slice(0, -'index.html'.length);
             else if (edRest.charAt(edRest.length - 1) !== '/' && edRest.slice(edRest.lastIndexOf('/') + 1).indexOf('.') === -1) edRest += '/';
             return redirect('/' + edSlug + '/demos' + edRest + qs);
           }
         }
         var expResIdx = uri.indexOf('/explore/results/research-agenda/');
         if (expResIdx > 1) {
           var erSlug = uri.slice(1, expResIdx);
           if (erSlug.indexOf('/') === -1) {
             var erRest = uri.slice(expResIdx + '/explore/results/research-agenda/'.length);
             if (!erRest || erRest === 'report.html' || erRest === 'index.html') return redirect('/' + erSlug + '/research/' + qs);
             return redirect('/' + erSlug + '/research/' + erRest + qs);
           }
         }

         // 5. Canonicalize primegen legacy theory_browser path & explicit /index.html
         if (uri === '/primegen/explore/analysis/theory_browser.html') {
           return redirect('/primegen/theory/');
         }
         if (uri === '/index.html') return redirect('/' + qs);
         if (uri.endsWith('/index.html')) return redirect(uri.slice(0, -'index.html'.length) + qs);

         if (uri.endsWith('/')) {
           request.uri += 'index.html';
           return request;
         }

         var lastSlash = uri.lastIndexOf('/');
         var lastSegment = uri.slice(lastSlash + 1);
         if (lastSegment && !lastSegment.includes('.')) {
           return redirect(uri + '/' + qs);
         }
         return request;
       }
     EOT
   }


    resource "aws_cloudfront_cache_policy" "website" {
      name        = "${replace(var.domain_name, ".", "-")}-brotli-gzip"
      comment     = "Cache policy for ${var.domain_name} with Brotli and Gzip compression"
      min_ttl     = 0
      default_ttl = 3600
      max_ttl     = 86400

      parameters_in_cache_key_and_forwarded_to_origin {
        enable_accept_encoding_brotli = true
        enable_accept_encoding_gzip   = true

        cookies_config {
          cookie_behavior = "none"
        }

        headers_config {
          header_behavior = "none"
        }

        query_strings_config {
          query_string_behavior = "none"
        }
      }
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
        allowed_methods            = ["GET", "HEAD", "OPTIONS"]
        cached_methods             = ["GET", "HEAD"]
        target_origin_id           = "s3-${aws_s3_bucket.website.id}"
        viewer_protocol_policy     = "redirect-to-https"
        compress                   = true
        cache_policy_id            = aws_cloudfront_cache_policy.website.id
        response_headers_policy_id = aws_cloudfront_response_headers_policy.security_headers.id

        function_association {
          event_type   = "viewer-request"
          function_arn = aws_cloudfront_function.rewrite_index.arn
        }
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