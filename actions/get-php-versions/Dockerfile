FROM composer:2.11.3@sha256:5b2137f112f939a92788ceb5e55f54859d9dbf467a44037cf7760bdda949f365

COPY composer.json composer.lock /opt/php-versions/
RUN composer --working-dir=/opt/php-versions install --no-dev --no-interaction --no-plugins --no-scripts --prefer-dist --no-progress
COPY src/ /opt/php-versions/src/

USER 65534:65534

HEALTHCHECK --interval=5m --timeout=10s --retries=3 CMD ["php", "--version"]

ENTRYPOINT ["php", "/opt/php-versions/src/cli.php"]
CMD ["/project", "--latest"]
