FROM composer:2.11.4@sha256:e9b7acaf51666397cca0df2e570b7e1bf01a3bb8154737244025b6e215baaa0e

COPY composer.json composer.lock /opt/php-versions/
RUN composer --working-dir=/opt/php-versions install --no-dev --no-interaction --no-plugins --no-scripts --prefer-dist --no-progress
COPY src/ /opt/php-versions/src/

USER 65534:65534

HEALTHCHECK --interval=5m --timeout=10s --retries=3 CMD ["php", "--version"]

ENTRYPOINT ["php", "/opt/php-versions/src/cli.php"]
CMD ["/project", "--latest"]
