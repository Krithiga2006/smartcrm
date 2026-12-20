package crm;

import static java.nio.charset.StandardCharsets.UTF_8;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.*;
import java.time.*;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.*;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.preauth.AbstractPreAuthenticatedProcessingFilter;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@EnableScheduling
@RestController
@RequestMapping("/api")
public class App {
  public static void main(String[] args) {
    SpringApplication.run(App.class, args);
  }

  final JdbcTemplate db;

  App(JdbcTemplate db) {
    this.db = db;
  }

  static String env(String key, String fallback) {
    return System.getenv().getOrDefault(key, fallback);
  }

  static final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder(11);
  static final byte[] key = env("JWT_SECRET", UUID.randomUUID().toString()).getBytes(UTF_8);

  static String encode(byte[] b) {
    return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
  }

  static String sign(String s) {
    try {
      Mac m = Mac.getInstance("HmacSHA256");
      m.init(new SecretKeySpec(key, "HmacSHA256"));
      return encode(m.doFinal(s.getBytes(UTF_8)));
    } catch (Exception e) {
      throw new IllegalStateException();
    }
  }

  record User(int id, String name, String email, String role, boolean active) {
    boolean admin() {
      return role.equals("Admin");
    }

    boolean sales() {
      return role.equals("Sales");
    }

    void require(boolean ok) {
      if (!ok) throw new Denied();
    }
  }

  static User me() {
    return (User) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
  }

  static class Denied extends RuntimeException {}

  static class Bad extends RuntimeException {
    Bad(String s) {
      super(s);
    }
  }

  static void check(boolean ok, String s) {
    if (!ok) throw new Bad(s);
  }

  User session(String sid) {
    return db.queryForObject(
        "select u.* from users u join sessions s on u.id=s.account where s.token=? and"
            + " s.expires>now() and u.active",
        (r, i) ->
            new User(
                r.getInt("id"),
                r.getString("name"),
                r.getString("email"),
                r.getString("role"),
                true),
        sid);
  }

  @Bean
  SecurityFilterChain chain(HttpSecurity http) throws Exception {
    return http.csrf(c -> c.disable())
        .sessionManagement(
            c ->
                c.sessionCreationPolicy(
                    org.springframework.security.config.http.SessionCreationPolicy.STATELESS))
        .addFilterBefore(
            (request, response, next) -> {
              var req = (HttpServletRequest) request;
              var res = (HttpServletResponse) response;
              if (req.getRequestURI().startsWith("/api/")
                  && !req.getRequestURI().equals("/api/health")) {
                if (!"1".equals(req.getHeader("X-CRM"))) {
                  res.sendError(403);
                  return;
                }
                if (!Set.of("/api/auth/login", "/api/auth/demo", "/api/auth/refresh")
                    .contains(req.getRequestURI())) {
                  try {
                    var t =
                        Arrays.stream(req.getCookies())
                            .filter(c -> c.getName().equals("access"))
                            .findFirst()
                            .orElseThrow()
                            .getValue()
                            .split("[.]");
                    if (!MessageDigest.isEqual(sign(t[0] + "." + t[1]).getBytes(), t[2].getBytes()))
                      throw new Denied();
                    var claims =
                        new com.fasterxml.jackson.databind.ObjectMapper()
                            .readTree(Base64.getUrlDecoder().decode(t[1]));
                    if (claims.get("exp").asLong() <= Instant.now().getEpochSecond())
                      throw new Denied();
                    var u = session(claims.get("sid").asText());
                    SecurityContextHolder.getContext()
                        .setAuthentication(
                            new UsernamePasswordAuthenticationToken(u, null, List.of()));
                  } catch (Exception e) {
                    res.sendError(401);
                    return;
                  }
                }
              }
              next.doFilter(request, response);
            },
            AbstractPreAuthenticatedProcessingFilter.class)
        .authorizeHttpRequests(
            a ->
                a.requestMatchers(
                        "/api/auth/login", "/api/auth/demo", "/api/auth/refresh", "/api/health")
                    .permitAll()
                    .requestMatchers("/api/**")
                    .authenticated()
                    .anyRequest()
                    .permitAll())
        .build();
  }

  void cookie(HttpServletResponse r, String name, String val, long seconds) {
    r.addHeader(
        "Set-Cookie",
        ResponseCookie.from(name, val)
            .httpOnly(true)
            .secure(Boolean.parseBoolean(env("SECURE_COOKIE", "false")))
            .sameSite("Strict")
            .path("/api")
            .maxAge(seconds)
            .build()
            .toString());
  }

  User issue(int id, HttpServletResponse r) {
    String raw = UUID.randomUUID().toString(), sid = sign(raw);
    db.update("insert into sessions values(?,?,now()+interval '7 days')", sid, id);
    String token =
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9."
            + encode(
                ("{\"sid\":\"" + sid + "\",\"exp\":" + (Instant.now().getEpochSecond() + 900) + "}")
                    .getBytes());
    cookie(r, "access", token + "." + sign(token), 900);
    cookie(r, "refresh", raw, 604800);
    return session(sid);
  }

  record Login(@NotBlank @Email String email, @NotBlank @Size(max = 72) String password) {}

  Map<String, Integer> attempts = new java.util.concurrent.ConcurrentHashMap<>();

  @org.springframework.scheduling.annotation.Scheduled(fixedRate = 60000)
  void clear() {
    attempts.clear();
    db.update("delete from sessions where expires<now()");
  }

  @org.springframework.beans.factory.annotation.Value("${spring.profiles.active:}")
  String profile;

  boolean demo() {
    return "development".equals(profile)
        && "true".equals(env("DEMO", "false"))
        && "local".equals(env("MAIL_MODE", "local"));
  }

  @PostMapping("/auth/demo")
  User demoLogin(HttpServletResponse r, HttpServletRequest req) {
    if (!demo() || attempts.merge(req.getRemoteAddr(), 1, Integer::sum) > 20) throw new Denied();
    return issue(
        db.queryForObject(
            "select id from users where role='Admin' and active order by id limit 1",
            Integer.class),
        r);
  }

  @PostMapping("/auth/login")
  User login(@Valid @RequestBody Login input, HttpServletRequest req, HttpServletResponse r) {
    check(
        attempts.merge(req.getRemoteAddr(), 1, Integer::sum) <= 20,
        "Too many attempts. Retry in one minute.");
    var users =
        db.queryForList("select * from users where active and email=?", input.email.toLowerCase());
    check(
        !users.isEmpty()
            && bcrypt.matches(input.password, (String) users.getFirst().get("password")),
        "Invalid email or password");
    return issue((int) users.getFirst().get("id"), r);
  }

  @PostMapping("/auth/refresh")
  @Transactional
  User refresh(@CookieValue(defaultValue = "") String refresh, HttpServletResponse r) {
    var ids =
        db.queryForList(
            "delete from sessions where token=? and expires>now() returning account",
            Integer.class,
            sign(refresh));
    if (ids.isEmpty()) throw new Denied();
    return issue(ids.getFirst(), r);
  }

  @PostMapping("/auth/logout")
  void logout(@CookieValue(defaultValue = "") String refresh, HttpServletResponse r) {
    db.update("delete from sessions where token=?", sign(refresh));
    cookie(r, "access", "", 0);
    cookie(r, "refresh", "", 0);
  }

  @GetMapping("/auth")
  User current() {
    return me();
  }

  @GetMapping("/health")
  Object health() {
    return Map.of("demo", demo(), "database", db.queryForObject("select 1", Integer.class));
  }

  @GetMapping("/users")
  Object users() {
    return db.queryForList(
        "select id,name,email,role,active from users "
            + (me().sales() ? "where id=" + me().id : "")
            + " order by id");
  }

  record Account(
      Integer id,
      @NotBlank String name,
      @NotBlank @Email String email,
      String role,
      boolean active,
      String password,
      String current) {}

  @PostMapping("/users")
  @Transactional
  void save(@Valid @RequestBody Account a) {
    boolean self = Objects.equals(a.id, me().id);
    var old =
        a.id == null ? null : db.queryForMap("select * from users where id=? for update", a.id);
    me().require(
            self
                || me().admin()
                || (!me().sales()
                    && a.role.equals("Sales")
                    && (old == null || old.get("role").equals("Sales"))));
    if (self)
      me().require(
              a.role.equals(me().role)
                  && a.active
                  && bcrypt.matches(a.current, (String) old.get("password")));
    boolean change = a.password != null && !a.password.isBlank();
    check(
        !change || a.password.length() >= 12 && a.password.getBytes().length <= 72,
        "Use 12–72 bytes for your password");
    if (old == null) {
      check(change, "Password required");
      db.update(
          "insert into users(name,email,role,password,active) values(?,?,?,?,?)",
          a.name,
          a.email.toLowerCase(),
          a.role,
          bcrypt.encode(a.password),
          a.active);
    } else {
      db.update(
          "update users set name=?,email=?,role=?,active=?,password=? where id=?",
          a.name,
          a.email.toLowerCase(),
          a.role,
          a.active,
          change ? bcrypt.encode(a.password) : old.get("password"),
          a.id);
      if (change || !a.active) db.update("delete from sessions where account=?", a.id);
    }
    db.update(
        "insert into events(actor,action) values(?,?)", me().id, "Account updated " + a.email);
  }
}

@RestControllerAdvice
class Errors {
  @ExceptionHandler(Exception.class)
  ResponseEntity<?> error(Exception e) {
    int code =
        e instanceof App.Denied
            ? 403
            : e instanceof org.springframework.dao.DataIntegrityViolationException
                    || e instanceof org.springframework.dao.OptimisticLockingFailureException
                ? 409
                : e instanceof NoSuchElementException ? 404 : 400;
    return ResponseEntity.status(code)
        .body(
            Map.of(
                "message",
                e instanceof App.Bad
                    ? e.getMessage()
                    : code == 409
                        ? "Duplicate email or stale record. Refresh and retry."
                        : code == 403
                            ? "Access denied"
                            : "Check the requested record and input values."));
  }
}
