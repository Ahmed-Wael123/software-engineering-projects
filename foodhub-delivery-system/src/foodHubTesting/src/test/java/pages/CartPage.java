package pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

public class CartPage {
    private WebDriver driver;
    private WebDriverWait wait;

    private By couponInput = By.id("cp");
    private By applyCouponButton = By.id("ap");
    private By addressInput = By.id("ad");
    private By paymentSelect = By.id("pm");
    private By placeOrderButton = By.id("co");

    private static final int STEP_DELAY_MS = 500;

    public CartPage(WebDriver driver, WebDriverWait wait) {
        this.driver = driver;
        this.wait = wait;
    }

    private void pause() {
        try {
            Thread.sleep(STEP_DELAY_MS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private String getItemIdByName(String itemName) {
        By line = By.xpath("//div[contains(@class,'line')][.//span[contains(.,'" + itemName + "')]]//button[@data-p]");
        WebElement plusBtn = wait.until(ExpectedConditions.presenceOfElementLocated(line));
        return plusBtn.getAttribute("data-p");
    }

    public boolean isItemPresent(String itemName) {
        By itemLocator = By.xpath("//div[contains(@class,'line')]//span[contains(.,'" + itemName + "')]");
        return wait.until(ExpectedConditions.visibilityOfElementLocated(itemLocator)).isDisplayed();
    }

    public void increaseQuantity(String itemName) {
        String id = getItemIdByName(itemName);
        wait.until(ExpectedConditions.elementToBeClickable(By.cssSelector("button[data-p='" + id + "']"))).click();
        pause();
    }

    public void decreaseQuantity(String itemName) {
        String id = getItemIdByName(itemName);
        wait.until(ExpectedConditions.elementToBeClickable(By.cssSelector("button[data-m='" + id + "']"))).click();
        pause();
    }

    public void applyCoupon(String code) {
        WebElement input = wait.until(ExpectedConditions.visibilityOfElementLocated(couponInput));
        input.clear();
        input.sendKeys(code);
        pause();
        driver.findElement(applyCouponButton).click();
        pause();
    }

    public void placeOrder(String address, String paymentValue) {
        WebElement addr = wait.until(ExpectedConditions.visibilityOfElementLocated(addressInput));
        addr.clear();
        addr.sendKeys(address);
        pause();

        if (paymentValue != null && !paymentValue.isEmpty()) {
            driver.findElement(paymentSelect).click();
            pause();
            driver.findElement(By.cssSelector("#pm option[value='" + paymentValue + "']")).click();
            pause();
        }

        driver.findElement(placeOrderButton).click();
        pause();
    }
}
