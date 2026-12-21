FROM composer:2.11.3@sha256:7300b1d7254fa3d1db0d6b30f006f7898fc768f28db6720607cb66e59566032f

COPY composer.json composer.lock /opt/php-versions/
RUN composer --working-dir=/opt/php-versions install --no-dev --no-interaction --no-plugins --no-scripts --prefer-dist --no-progress
COPY src/ /opt/php-versions/src/

USER 65534:65534

HEALTHCHECK --interval=5m --timeout=10s --retries=3 CMD ["php", "--version"]

ENTRYPOINT ["php", "/opt/php-versions/src/cli.php"]
CMD ["/project", "--latest"]
